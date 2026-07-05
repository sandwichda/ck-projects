import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { searchEpisodes } from './podcastIndexClient';
import { expandPlace, scoreCandidates } from './scoringService';
import type { DiscoverResponse, PodcastIndexEpisode, ScoredEpisode } from './types';

const InputSchema = z.object({
  place: z.string().min(1).max(120),
});

// Hard-coded expansion override for the Phase 0 reference place, so scoring-prompt
// iterations against Carcassonne stay deterministic (no LLM variance in the
// candidate pool). Every other place gets expansions from a small Gemini call —
// bare-term search alone is unusable for ambiguous names (see expandPlace).
const EXPANSION_OVERRIDES: Record<string, string[]> = {
  carcassonne: ['Aude', 'Languedoc', 'Cathar'],
};

async function expansionsFor(place: string): Promise<string[]> {
  return EXPANSION_OVERRIDES[place.toLowerCase().trim()] ?? expandPlace(place);
}

function dedupe(eps: PodcastIndexEpisode[]): PodcastIndexEpisode[] {
  const seen = new Set<string>();
  const out: PodcastIndexEpisode[] = [];
  for (const e of eps) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    out.push(e);
  }
  return out;
}

// Weighted blend. Relevance matters more than quality signal — a high-quality
// episode about somewhere else is useless here. Tweak after seeing real output.
function combine(relevance: number, qualitySignal: number): number {
  return 0.7 * relevance + 0.3 * qualitySignal;
}

export const discover = onCall<unknown, Promise<DiscoverResponse>>(
  // invoker 'public' is the callable default, but declared explicitly because the
  // first (half-failed) deploy created the Cloud Run service without the
  // allUsers run.invoker binding → 403 for every caller, surfaced as `internal`
  // in the app. Declaring it makes the CLI assert the policy on every deploy.
  { region: 'us-central1', timeoutSeconds: 60, memory: '512MiB', invoker: 'public' },
  async (req) => {
    const parsed = InputSchema.safeParse(req.data);
    if (!parsed.success) {
      throw new HttpsError('invalid-argument', parsed.error.message);
    }
    const place = parsed.data.place.trim();

    const expansionTerms = await expansionsFor(place);
    const queries = [place, ...expansionTerms];
    const perQuery = Math.ceil(30 / queries.length);

    const batches = await Promise.all(
      queries.map((q) => searchEpisodes(q, { max: perQuery })),
    );
    const candidates = dedupe(batches.flat()).slice(0, 30);

    if (candidates.length === 0) {
      return { place, expansionTerms, candidatesConsidered: 0, results: [] };
    }

    const scores = await scoreCandidates(place, candidates);
    const byId = new Map(candidates.map((c) => [c.id, c]));

    // Phase 0: return all scored candidates so the user can see what got
    // ranked 11+ during prompt iteration. Trim back to top 10 once the
    // prompt is stable.
    const ranked: ScoredEpisode[] = scores
      .map((s) => {
        const ep = byId.get(s.episodeId);
        if (!ep) return null;
        return {
          episodeId: ep.id,
          title: ep.title,
          showName: ep.feedTitle,
          description: ep.description,
          audioUrl: ep.enclosureUrl,
          durationSeconds: ep.duration,
          publishedAt: ep.datePublished,
          language: ep.feedLanguage,
          relevance: s.relevance,
          qualitySignal: s.qualitySignal,
          combinedScore: combine(s.relevance, s.qualitySignal),
          justification: s.justification,
        };
      })
      .filter((e): e is ScoredEpisode => e !== null)
      .sort((a, b) => b.combinedScore - a.combinedScore);

    return {
      place,
      expansionTerms,
      candidatesConsidered: candidates.length,
      results: ranked,
    };
  },
);
