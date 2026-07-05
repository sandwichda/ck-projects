// Episode metadata — the shape the player, playlists, and continue-listening all
// work with. Mirrors the fields the `discover` function returns per episode.
export interface EpisodeMeta {
  episodeId: string;
  title: string;
  showName: string;
  description: string;
  audioUrl: string;
  durationSeconds: number;
  publishedAt: number; // unix seconds
  language: string | null;
}

// A discover result is an episode plus its relevance scoring.
export interface ScoredEpisode extends EpisodeMeta {
  relevance: number; // 0-1
  qualitySignal: number; // 0-1
  combinedScore: number; // 0-1 (relevance + qualitySignal weighted)
  justification: string;
}

export interface DiscoverResponse {
  place: string;
  expansionTerms: string[]; // search terms used alongside the bare place name
  candidatesConsidered: number;
  results: ScoredEpisode[];
}

// A user-curated playlist. Episode metadata lives in the episode cache; the
// playlist only holds ordered ids.
export interface Playlist {
  id: string;
  name: string;
  episodeIds: string[];
  createdAt: number;
}

// Per-episode playback progress, for resume + continue-listening.
export interface PlaybackProgress {
  position: number; // seconds
  duration: number; // seconds (0 if not yet known)
  updatedAt: number; // unix ms
}
