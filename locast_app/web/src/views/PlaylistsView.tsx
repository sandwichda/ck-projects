import { useState } from 'react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../player/PlayerContext';
import { EpisodeCard } from '../components/EpisodeCard';
import { AddToPlaylistSheet } from '../components/AddToPlaylistSheet';
import type { EpisodeMeta } from '../types';

export function PlaylistsView() {
  const { playlists, getEpisode, createPlaylist, deletePlaylist, removeFromPlaylist } = useLibrary();
  const player = usePlayer();

  const [openId, setOpenId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [addTarget, setAddTarget] = useState<EpisodeMeta | null>(null);

  const open = playlists.find((p) => p.id === openId) ?? null;

  // Resolve a playlist's episode ids to cached metadata, dropping any we somehow
  // don't have metadata for.
  function episodesOf(episodeIds: string[]): EpisodeMeta[] {
    return episodeIds
      .map((id) => getEpisode(id))
      .filter((e): e is EpisodeMeta => e !== undefined);
  }

  if (open) {
    const episodes = episodesOf(open.episodeIds);
    return (
      <div className="mx-auto max-w-2xl px-4 py-7 sm:px-6 sm:py-10">
        <button
          type="button"
          onClick={() => setOpenId(null)}
          className="mb-4 text-sm font-semibold text-bark-600 hover:text-bark-800"
        >
          ‹ All playlists
        </button>
        <h1 className="font-display text-3xl font-bold text-sage-800">{open.name}</h1>
        <p className="mt-1 text-sm text-bark-600">{episodes.length} episodes</p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            disabled={episodes.length === 0}
            onClick={() => player.playQueue(episodes, 0)}
            className="rounded-full bg-sage-600 px-5 py-2.5 font-semibold text-cream-50 hover:bg-sage-700 disabled:opacity-50"
          >
            ▶ Play all
          </button>
          <button
            type="button"
            onClick={() => {
              deletePlaylist(open.id);
              setOpenId(null);
            }}
            className="rounded-full border border-clay-400 px-5 py-2.5 font-semibold text-clay-600 hover:bg-clay-100"
          >
            Delete
          </button>
        </div>

        {episodes.length === 0 ? (
          <p className="mt-8 text-center text-bark-400">
            Nothing here yet — add episodes from the Discover tab.
          </p>
        ) : (
          <ol className="mt-6 space-y-4">
            {episodes.map((ep, i) => (
              <EpisodeCard
                key={ep.episodeId}
                ep={ep}
                onPlay={() => player.playQueue(episodes, i)}
                onAdd={setAddTarget}
                onRemove={() => removeFromPlaylist(open.id, ep.episodeId)}
              />
            ))}
          </ol>
        )}
        <AddToPlaylistSheet target={addTarget} onClose={() => setAddTarget(null)} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-7 sm:px-6 sm:py-10">
      <h1 className="font-display text-4xl font-bold text-sage-800">Playlists</h1>
      <p className="font-display mt-1 text-lg italic text-bark-600">your gathered episodes</p>

      <div className="mt-6 flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && newName.trim()) {
              createPlaylist(newName);
              setNewName('');
            }
          }}
          placeholder="New playlist name"
          className="min-w-0 flex-1 rounded-full border border-cream-400 bg-cream-50 px-5 py-3 text-base text-bark-800 placeholder:text-bark-400 focus:border-sage-600 focus:outline-none focus:ring-2 focus:ring-sage-200"
        />
        <button
          type="button"
          disabled={!newName.trim()}
          onClick={() => {
            createPlaylist(newName);
            setNewName('');
          }}
          className="shrink-0 rounded-full bg-sage-600 px-5 py-3 font-semibold text-cream-50 hover:bg-sage-700 disabled:opacity-50"
        >
          Create
        </button>
      </div>

      {playlists.length === 0 ? (
        <p className="mt-10 text-center text-bark-400">
          No playlists yet. Create one above, then add episodes with the ＋ button on any episode.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {playlists.map((pl) => (
            <li key={pl.id}>
              <button
                type="button"
                onClick={() => setOpenId(pl.id)}
                className="flex w-full items-center justify-between rounded-2xl border border-cream-300 bg-cream-50/90 p-4 text-left shadow-sm transition-colors hover:bg-cream-100"
              >
                <span className="min-w-0">
                  <span className="block truncate font-display text-xl font-semibold text-bark-800">
                    {pl.name}
                  </span>
                  <span className="text-sm text-bark-600">{pl.episodeIds.length} episodes</span>
                </span>
                <span className="text-bark-400">›</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
