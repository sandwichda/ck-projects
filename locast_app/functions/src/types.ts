// Shared types across the function. Mirrors web/src/types.ts on the response shape.

export interface PodcastIndexEpisode {
  id: string;
  title: string;
  description: string;
  enclosureUrl: string;
  duration: number; // seconds
  datePublished: number; // unix seconds
  feedTitle: string;
  feedId: string;
  feedLanguage: string | null;
}

export interface RawScore {
  episodeId: string;
  relevance: number;
  qualitySignal: number;
  justification: string;
}

export interface ScoredEpisode {
  episodeId: string;
  title: string;
  showName: string;
  description: string;
  audioUrl: string;
  durationSeconds: number;
  publishedAt: number;
  language: string | null;
  relevance: number;
  qualitySignal: number;
  combinedScore: number;
  justification: string;
}

export interface DiscoverResponse {
  place: string;
  expansionTerms: string[]; // search terms used alongside the bare place name
  candidatesConsidered: number;
  results: ScoredEpisode[];
}
