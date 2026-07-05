import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { readJSON, uid, writeJSON } from '../lib/storage';
import type { DiscoverResponse, EpisodeMeta, PlaybackProgress, Playlist } from '../types';

// The Library is all persisted *data*: recent searches, playlists, playback
// progress, and a metadata cache so playlists / continue-listening can render
// episodes without re-fetching. Pure localStorage-backed state — the audio
// engine (PlayerContext) reads/writes progress + cache through here.

const MAX_RECENT = 5;
// Below this many seconds we treat playback as "not really started"; above
// IN_PROGRESS_MAX fraction we treat it as finished. Both bounds keep the
// continue-listening shelf meaningful.
const IN_PROGRESS_MIN_SECONDS = 15;
const IN_PROGRESS_MAX_FRACTION = 0.97;
// Results cache: a place's episode ranking is stable day-to-day, so we cache the
// whole discover response per place and skip the (paid) re-score on repeat
// searches. 14-day TTL so new episodes about a place eventually surface; a
// manual refresh forces a fresh run sooner. Capped so localStorage can't grow
// without bound.
const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 30;

interface CachedResult {
  response: DiscoverResponse;
  cachedAt: number;
}

const normalizePlace = (place: string) => place.trim().toLowerCase();

interface LibraryValue {
  recentSearches: string[];
  addRecentSearch: (place: string) => void;

  playlists: Playlist[];
  createPlaylist: (name: string) => Playlist;
  renamePlaylist: (id: string, name: string) => void;
  deletePlaylist: (id: string) => void;
  addToPlaylist: (playlistId: string, ep: EpisodeMeta) => void;
  // Find-or-create a playlist by name and append the episode, in one atomic
  // update (race-safe for rapid swipes). Used by swipe-right → place playlist.
  addToPlaylistByName: (name: string, ep: EpisodeMeta) => void;
  removeFromPlaylist: (playlistId: string, episodeId: string) => void;

  cacheEpisode: (ep: EpisodeMeta) => void;
  getEpisode: (id: string) => EpisodeMeta | undefined;

  saveProgress: (id: string, position: number, duration: number) => void;
  getProgress: (id: string) => PlaybackProgress | undefined;
  clearProgress: (id: string) => void;
  progress: Record<string, PlaybackProgress>;

  continueListening: EpisodeMeta[];

  getCachedResult: (place: string) => DiscoverResponse | undefined;
  setCachedResult: (place: string, response: DiscoverResponse) => void;
}

const LibraryContext = createContext<LibraryValue | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJSON<string[]>('recentSearches', []),
  );
  const [playlists, setPlaylists] = useState<Playlist[]>(() =>
    readJSON<Playlist[]>('playlists', []),
  );
  const [episodeCache, setEpisodeCache] = useState<Record<string, EpisodeMeta>>(() =>
    readJSON<Record<string, EpisodeMeta>>('episodeCache', {}),
  );
  const [progress, setProgress] = useState<Record<string, PlaybackProgress>>(() =>
    readJSON<Record<string, PlaybackProgress>>('progress', {}),
  );
  const [resultsCache, setResultsCache] = useState<Record<string, CachedResult>>(() =>
    readJSON<Record<string, CachedResult>>('resultsCache', {}),
  );

  useEffect(() => writeJSON('recentSearches', recentSearches), [recentSearches]);
  useEffect(() => writeJSON('playlists', playlists), [playlists]);
  useEffect(() => writeJSON('episodeCache', episodeCache), [episodeCache]);
  useEffect(() => writeJSON('progress', progress), [progress]);
  useEffect(() => writeJSON('resultsCache', resultsCache), [resultsCache]);

  const addRecentSearch = useCallback((place: string) => {
    const trimmed = place.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const deduped = prev.filter((p) => p.toLowerCase() !== trimmed.toLowerCase());
      return [trimmed, ...deduped].slice(0, MAX_RECENT);
    });
  }, []);

  const cacheEpisode = useCallback((ep: EpisodeMeta) => {
    setEpisodeCache((prev) => {
      const existing = prev[ep.episodeId];
      // Avoid a state churn if nothing meaningful changed.
      if (existing && existing.audioUrl === ep.audioUrl && existing.title === ep.title) {
        return prev;
      }
      return { ...prev, [ep.episodeId]: ep };
    });
  }, []);

  const getEpisode = useCallback((id: string) => episodeCache[id], [episodeCache]);

  const createPlaylist = useCallback((name: string): Playlist => {
    const playlist: Playlist = {
      id: uid(),
      name: name.trim() || 'Untitled playlist',
      episodeIds: [],
      createdAt: Date.now(),
    };
    setPlaylists((prev) => [playlist, ...prev]);
    return playlist;
  }, []);

  const renamePlaylist = useCallback((id: string, name: string) => {
    setPlaylists((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p)),
    );
  }, []);

  const deletePlaylist = useCallback((id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const addToPlaylist = useCallback(
    (playlistId: string, ep: EpisodeMeta) => {
      cacheEpisode(ep);
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === playlistId && !p.episodeIds.includes(ep.episodeId)
            ? { ...p, episodeIds: [...p.episodeIds, ep.episodeId] }
            : p,
        ),
      );
    },
    [cacheEpisode],
  );

  const addToPlaylistByName = useCallback(
    (name: string, ep: EpisodeMeta) => {
      cacheEpisode(ep);
      const wanted = name.trim();
      setPlaylists((prev) => {
        const key = wanted.toLowerCase();
        const existing = prev.find((p) => p.name.trim().toLowerCase() === key);
        if (existing) {
          if (existing.episodeIds.includes(ep.episodeId)) return prev;
          return prev.map((p) =>
            p.id === existing.id ? { ...p, episodeIds: [...p.episodeIds, ep.episodeId] } : p,
          );
        }
        const playlist: Playlist = {
          id: uid(),
          name: wanted || 'Untitled playlist',
          episodeIds: [ep.episodeId],
          createdAt: Date.now(),
        };
        return [playlist, ...prev];
      });
    },
    [cacheEpisode],
  );

  const removeFromPlaylist = useCallback((playlistId: string, episodeId: string) => {
    setPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId
          ? { ...p, episodeIds: p.episodeIds.filter((id) => id !== episodeId) }
          : p,
      ),
    );
  }, []);

  const saveProgress = useCallback((id: string, position: number, duration: number) => {
    setProgress((prev) => ({
      ...prev,
      [id]: { position, duration: duration || prev[id]?.duration || 0, updatedAt: Date.now() },
    }));
  }, []);

  const getProgress = useCallback((id: string) => progress[id], [progress]);

  const clearProgress = useCallback((id: string) => {
    setProgress((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const getCachedResult = useCallback(
    (place: string): DiscoverResponse | undefined => {
      const entry = resultsCache[normalizePlace(place)];
      if (!entry) return undefined;
      if (Date.now() - entry.cachedAt > CACHE_TTL_MS) return undefined;
      return entry.response;
    },
    [resultsCache],
  );

  const setCachedResult = useCallback((place: string, response: DiscoverResponse) => {
    setResultsCache((prev) => {
      const next: Record<string, CachedResult> = {
        ...prev,
        [normalizePlace(place)]: { response, cachedAt: Date.now() },
      };
      // Evict oldest entries if over the cap.
      const keys = Object.keys(next);
      if (keys.length > CACHE_MAX_ENTRIES) {
        keys
          .sort((a, b) => next[a].cachedAt - next[b].cachedAt)
          .slice(0, keys.length - CACHE_MAX_ENTRIES)
          .forEach((k) => delete next[k]);
      }
      return next;
    });
  }, []);

  const continueListening = useMemo<EpisodeMeta[]>(() => {
    return Object.entries(progress)
      .filter(([id, p]) => {
        if (!episodeCache[id]) return false;
        if (p.position < IN_PROGRESS_MIN_SECONDS) return false;
        if (p.duration > 0 && p.position >= p.duration * IN_PROGRESS_MAX_FRACTION) return false;
        return true;
      })
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .map(([id]) => episodeCache[id])
      .slice(0, 12);
  }, [progress, episodeCache]);

  const value = useMemo<LibraryValue>(
    () => ({
      recentSearches,
      addRecentSearch,
      playlists,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addToPlaylist,
      addToPlaylistByName,
      removeFromPlaylist,
      cacheEpisode,
      getEpisode,
      saveProgress,
      getProgress,
      clearProgress,
      progress,
      continueListening,
      getCachedResult,
      setCachedResult,
    }),
    [
      recentSearches,
      addRecentSearch,
      playlists,
      createPlaylist,
      renamePlaylist,
      deletePlaylist,
      addToPlaylist,
      addToPlaylistByName,
      removeFromPlaylist,
      cacheEpisode,
      getEpisode,
      saveProgress,
      getProgress,
      clearProgress,
      progress,
      continueListening,
      getCachedResult,
      setCachedResult,
    ],
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary must be used within a LibraryProvider');
  return ctx;
}
