import type { PodcastIndexEpisode } from './types';

// Single point of contact with the podcast catalogue. Phase 0 uses Apple's
// iTunes Search API — it's the only free, no-auth, episode-level free-text
// search available. Podcast Index was the original plan but its /search/byterm
// returns feeds (whole podcasts) not episodes, which is the wrong shape for
// "find episodes about a place". File kept named podcastIndexClient.ts for now
// to minimise diff; rename later if we add multiple sources.
//
// Rate limit: iTunes Search is soft-throttled around 20 req/min, fine for
// personal use. No User-Agent restriction.

const API_BASE = 'https://itunes.apple.com';
const USER_AGENT = 'Locast/0.1 (Phase 0)';

interface RawITunesEpisode {
  trackId?: number;
  trackName?: string;
  description?: string;
  episodeUrl?: string;
  previewUrl?: string;
  collectionName?: string;
  collectionId?: number;
  trackTimeMillis?: number;
  releaseDate?: string;
  country?: string;
}

function normalize(item: RawITunesEpisode): PodcastIndexEpisode | null {
  const audioUrl = item.episodeUrl ?? item.previewUrl;
  if (!item.trackId || !audioUrl || !item.trackName) return null;
  return {
    id: String(item.trackId),
    title: item.trackName,
    description: item.description ?? '',
    enclosureUrl: audioUrl,
    duration: Math.round((item.trackTimeMillis ?? 0) / 1000),
    datePublished: item.releaseDate
      ? Math.floor(new Date(item.releaseDate).getTime() / 1000)
      : 0,
    feedTitle: item.collectionName ?? 'Unknown show',
    feedId: String(item.collectionId ?? ''),
    feedLanguage: null,
  };
}

export async function searchEpisodes(
  query: string,
  opts: { max?: number } = {},
): Promise<PodcastIndexEpisode[]> {
  const max = opts.max ?? 30;
  const url = new URL(`${API_BASE}/search`);
  url.searchParams.set('term', query);
  url.searchParams.set('entity', 'podcastEpisode');
  url.searchParams.set('limit', String(max));

  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) {
    const body = await res.text().catch(() => '<no body>');
    throw new Error(
      `iTunes Search ${res.status} on "${query}": ${body.slice(0, 300)}`,
    );
  }
  const body = (await res.json()) as { results?: RawITunesEpisode[] };
  const items = body.results ?? [];
  return items.map(normalize).filter((e): e is PodcastIndexEpisode => e !== null);
}
