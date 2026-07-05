import { useState, type FormEvent } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../player/PlayerContext';
import { EpisodeCard } from '../components/EpisodeCard';
import { SwipeDeck } from '../components/SwipeDeck';
import { AddToPlaylistSheet } from '../components/AddToPlaylistSheet';
import { EpisodeDetailSheet } from '../components/EpisodeDetailSheet';
import type { DiscoverResponse, EpisodeMeta, ScoredEpisode } from '../types';

const discover = httpsCallable<{ place: string }, DiscoverResponse>(functions, 'discover');

type ViewMode = 'deck' | 'list';

export function DiscoverView() {
  const {
    recentSearches,
    addRecentSearch,
    continueListening,
    getCachedResult,
    setCachedResult,
    addToPlaylistByName,
  } = useLibrary();
  const player = usePlayer();

  const [place, setPlace] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiscoverResponse | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('deck');
  const [addTarget, setAddTarget] = useState<EpisodeMeta | null>(null);
  const [detailTarget, setDetailTarget] = useState<ScoredEpisode | EpisodeMeta | null>(null);

  async function run(query: string, force = false) {
    const q = query.trim();
    if (!q) return;

    if (!force) {
      const cached = getCachedResult(q);
      if (cached) {
        setResult(cached);
        setFromCache(true);
        setError(null);
        addRecentSearch(q);
        return;
      }
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setFromCache(false);
    try {
      const { data } = await discover({ place: q });
      setResult(data);
      setCachedResult(q, data);
      addRecentSearch(q);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(place);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-7 sm:px-6 sm:py-10">
      <header className="mb-6 text-center sm:mb-8">
        <h1 className="font-display text-4xl font-bold tracking-wide text-sage-800 sm:text-5xl">
          Locast
        </h1>
        <p className="font-display mt-1 text-lg italic text-bark-600">
          stories from the places you wander
        </p>
        <div className="mt-3 text-sm tracking-[0.4em] text-sage-400" aria-hidden>
          ❀ ✿ ❀
        </div>
      </header>

      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoCapitalize="words"
          autoCorrect="off"
          value={place}
          onChange={(e) => setPlace(e.target.value)}
          placeholder="somewhere lovely…"
          className="min-w-0 flex-1 rounded-full border border-cream-400 bg-cream-50 px-5 py-3 text-base text-bark-800 placeholder:text-bark-400 focus:border-sage-600 focus:outline-none focus:ring-2 focus:ring-sage-200"
          disabled={loading}
        />
        <button
          type="submit"
          disabled={loading || !place.trim()}
          className="shrink-0 rounded-full bg-sage-600 px-5 py-3 font-semibold text-cream-50 shadow-sm transition-colors hover:bg-sage-700 active:bg-sage-800 disabled:cursor-not-allowed disabled:opacity-50 sm:px-6"
        >
          {loading ? 'Foraging…' : 'Discover'}
        </button>
      </form>

      {/* Recent searches */}
      {recentSearches.length > 0 && !result && !loading && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-bark-400">Recent</p>
          <div className="flex flex-wrap gap-2">
            {recentSearches.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setPlace(r);
                  void run(r);
                }}
                className="rounded-full border border-cream-400 bg-cream-50 px-4 py-1.5 text-sm text-bark-700 transition-colors hover:bg-sage-100"
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Continue listening */}
      {continueListening.length > 0 && !result && !loading && (
        <div className="mt-7">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-bark-400">
            Continue listening
          </p>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
            {continueListening.map((ep) => (
              <button
                key={ep.episodeId}
                type="button"
                onClick={() => player.play(ep)}
                className="w-44 shrink-0 rounded-2xl border border-cream-300 bg-cream-50/90 p-3 text-left shadow-sm"
              >
                <div className="mb-2 flex h-20 items-center justify-center rounded-xl bg-sage-600 text-3xl">
                  🌼
                </div>
                <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-bark-800">
                  {ep.title}
                </p>
                <p className="mt-0.5 truncate text-xs text-bark-600">{ep.showName}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="mt-5 rounded-2xl border border-clay-400 bg-clay-100 p-4 text-sm text-clay-700">
          {error}
        </div>
      )}

      {loading && (
        <p className="font-display mt-8 text-center text-lg italic text-bark-600">
          Gathering episodes from the meadow — about fifteen seconds…
        </p>
      )}

      {result && (
        <div className="mt-6">
          <div className="mb-3 text-center">
            <p className="text-sm text-bark-600">
              {result.results.length} of {result.candidatesConsidered} candidates for{' '}
              <span className="font-semibold text-sage-800">{result.place}</span>
            </p>
            {result.expansionTerms?.length > 0 && (
              <p className="mt-1 text-xs text-bark-400">
                also searched: {result.expansionTerms.join(' · ')}
              </p>
            )}
            <p className="mt-1 text-xs text-bark-400">
              {fromCache ? 'cached result · ' : ''}
              <button
                type="button"
                onClick={() => void run(result.place, true)}
                className="font-semibold text-sage-700 hover:text-sage-800"
              >
                ↻ Refresh
              </button>
            </p>
          </div>

          {/* Deck / list toggle */}
          <div className="mb-4 flex justify-center">
            <div className="inline-flex rounded-full border border-cream-400 bg-cream-50 p-0.5">
              {(['deck', 'list'] as ViewMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`rounded-full px-4 py-1.5 text-sm font-semibold capitalize transition-colors ${
                    viewMode === m ? 'bg-sage-600 text-cream-50' : 'text-bark-600'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {viewMode === 'deck' ? (
            <SwipeDeck
              key={result.place}
              episodes={result.results}
              playlistName={result.place}
              onSave={(ep) => addToPlaylistByName(result.place, ep)}
              onDetails={setDetailTarget}
            />
          ) : (
            <ol className="space-y-4">
              {result.results.map((ep, i) => (
                <EpisodeCard
                  key={ep.episodeId}
                  ep={ep}
                  rank={i + 1}
                  onPlay={() => player.playQueue(result.results, i)}
                  onAdd={setAddTarget}
                />
              ))}
            </ol>
          )}
        </div>
      )}

      <EpisodeDetailSheet
        target={detailTarget}
        onClose={() => setDetailTarget(null)}
        onAdd={(ep) => {
          setDetailTarget(null);
          setAddTarget(ep);
        }}
      />
      <AddToPlaylistSheet target={addTarget} onClose={() => setAddTarget(null)} />
    </div>
  );
}
