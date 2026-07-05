import { GoogleGenAI, Type } from '@google/genai';
import type { PodcastIndexEpisode, RawScore } from './types';

// Single point of contact with the LLM. Every relevance/quality score in Locast
// goes through this module so model + provider swaps are a one-file change.
//
// Phase 0 uses Gemini 2.5 Flash via Google AI Studio's free tier — generous
// enough for personal-use iteration and native JSON-schema output.

let _client: GoogleGenAI | null = null;
function client(): GoogleGenAI {
  if (_client) return _client;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY not set in functions/.env');
  _client = new GoogleGenAI({ apiKey });
  return _client;
}

function model(): string {
  return process.env.GEMINI_MODEL ?? 'gemini-2.5-flash';
}

function truncate(s: string, max = 1500): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1) + '…';
}

interface CandidateForPrompt {
  episodeId: string;
  title: string;
  show: string;
  description: string;
  durationMinutes: number;
}

// OpenAPI-subset schema. Gemini enforces this — output is guaranteed valid JSON
// matching the shape, so we don't need any defensive string parsing.
const responseSchema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      episodeId: { type: Type.STRING },
      relevance: { type: Type.NUMBER },
      quality_signal: { type: Type.NUMBER },
      justification: { type: Type.STRING },
    },
    required: ['episodeId', 'relevance', 'quality_signal', 'justification'],
    propertyOrdering: ['episodeId', 'relevance', 'quality_signal', 'justification'],
  },
};

function buildPrompt(place: string, candidates: CandidateForPrompt[]): string {
  return [
    `You are scoring podcast episodes for relevance to a place: ${place}.`,
    '',
    `Hard rules (apply before the scoring axes):`,
    `- The user wants English-language content. If the episode's title and description are not predominantly in English, set relevance to 0 regardless of how directly the content is about ${place}.`,
    '',
    `For each candidate below, return two scores between 0 and 1 and a one-sentence justification:`,
    `- relevance: how strongly the episode is *substantively about* ${place}, its region, history, culture, or notable connection. An episode that only mentions ${place} in passing scores low. An episode about a neighbouring area or the broader region scores moderately. An episode dedicated to ${place} or its immediate context scores high.`,
    `- quality_signal: based on title, show, duration and description, does this look like a substantive, *informational* episode about the place? Penalise extremely short clips, low-effort descriptions, obvious ads or trailers, AI-generated junk, and sleep-aid / meditation / hypnosis / sleep-story genres (which are not informational regardless of how polished they sound — score them quality 0.2 or below even when they mention the place by name). Reward thoughtful descriptions, reputable shows, and episodes of substantial length.`,
    '',
    `Be strict. It is fine for many candidates to score below 0.5 on either axis. Return one object per candidate, preserving the input episodeId verbatim.`,
    '',
    'Candidates:',
    JSON.stringify(candidates, null, 2),
  ].join('\n');
}

// Free-tier gemini-2.5-flash intermittently returns 503 UNAVAILABLE ("high
// demand") and 429 rate limits. Both are transient — retry with backoff
// rather than surfacing an opaque `internal` error to the client.
function isTransient(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return status === 503 || status === 429;
}

async function withRetry<T>(fn: () => Promise<T>, delaysMs = [2000, 5000, 10000]): Promise<T> {
  for (const delay of delaysMs) {
    try {
      return await fn();
    } catch (err) {
      if (!isTransient(err)) throw err;
      console.warn(`[scoringService] transient Gemini error, retrying in ${delay}ms`);
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  return fn();
}

function coerceScore(n: unknown): number {
  if (typeof n !== 'number' || Number.isNaN(n)) return 0;
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

const expansionSchema = {
  type: Type.OBJECT,
  properties: {
    terms: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ['terms'],
};

// Generate disambiguating search terms for a place. Bare place names are
// terrible iTunes queries when the name is ambiguous — "Wellington" matches a
// Flop House co-host's surname and fills the whole candidate pool with movie
// reviews. A disambiguated query ("Wellington New Zealand") returns a clean
// pool. Failure here must not kill discovery — callers fall back to bare-term
// search on [].
export async function expandPlace(place: string): Promise<string[]> {
  const prompt = [
    `You generate podcast search queries for finding episodes about a place: ${place}.`,
    '',
    `Return 3 to 4 short search terms (1-4 words each) that would surface podcast episodes substantively about this place:`,
    `- the place name followed by its country (for disambiguation),`,
    `- the surrounding region, district, or county,`,
    `- one or two strongly associated topics, landmarks, historical events, or alternate names.`,
    '',
    `Do not include the bare place name "${place}" by itself — the caller already searches that.`,
  ].join('\n');

  try {
    const response = await withRetry(() =>
      client().models.generateContent({
        model: model(),
        contents: prompt,
        config: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: expansionSchema,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    );
    const parsed = JSON.parse(response.text ?? '{}') as { terms?: unknown };
    const terms = Array.isArray(parsed.terms)
      ? parsed.terms.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : [];
    console.log('[scoringService] expandPlace', JSON.stringify({ place, terms }));
    return terms.slice(0, 4);
  } catch (err) {
    console.warn('[scoringService] expandPlace failed, falling back to bare term', err);
    return [];
  }
}

export async function scoreCandidates(
  place: string,
  candidates: PodcastIndexEpisode[],
): Promise<RawScore[]> {
  if (candidates.length === 0) return [];

  const forPrompt: CandidateForPrompt[] = candidates.map((c) => ({
    episodeId: c.id,
    title: c.title,
    show: c.feedTitle,
    description: truncate(c.description),
    durationMinutes: Math.round((c.duration ?? 0) / 60),
  }));

  const t0 = Date.now();
  const response = await withRetry(() =>
    client().models.generateContent({
      model: model(),
      contents: buildPrompt(place, forPrompt),
      config: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema,
        // Gemini 2.5 enables "thinking" by default, which adds 20-30 s of latency
        // for a structured classification task that doesn't benefit from chain-of-
        // thought. Disable it. GEMINI_THINKING=on restores the default (A/B tests).
        ...(process.env.GEMINI_THINKING === 'on'
          ? {}
          : { thinkingConfig: { thinkingBudget: 0 } }),
      },
    }),
  );
  const latencyMs = Date.now() - t0;

  const text = response.text;
  if (!text) throw new Error('scoringService: model returned no text');

  console.log('[scoringService]', JSON.stringify({
    model: model(),
    candidates: candidates.length,
    promptTokens: response.usageMetadata?.promptTokenCount,
    outputTokens: response.usageMetadata?.candidatesTokenCount,
    latencyMs,
  }));

  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new Error('scoringService: model output was not a JSON array');
  }

  const validIds = new Set(candidates.map((c) => c.id));
  const scores: RawScore[] = [];
  for (const row of parsed) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const episodeId = String(r.episodeId ?? '');
    if (!validIds.has(episodeId)) continue;
    scores.push({
      episodeId,
      relevance: coerceScore(r.relevance),
      qualitySignal: coerceScore(r.quality_signal),
      justification: typeof r.justification === 'string' ? r.justification : '',
    });
  }
  return scores;
}
