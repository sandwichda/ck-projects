import { useState } from 'react';
import { useLibrary } from '../context/LibraryContext';
import type { EpisodeMeta } from '../types';

// Bottom sheet for adding one episode to playlists. Tap a playlist to toggle the
// episode in/out; create a new playlist inline.
export function AddToPlaylistSheet({
  target,
  onClose,
}: {
  target: EpisodeMeta | null;
  onClose: () => void;
}) {
  const { playlists, createPlaylist, addToPlaylist, removeFromPlaylist } = useLibrary();
  const [newName, setNewName] = useState('');

  if (!target) return null;

  function toggle(playlistId: string, contains: boolean) {
    if (!target) return;
    if (contains) removeFromPlaylist(playlistId, target.episodeId);
    else addToPlaylist(playlistId, target);
  }

  function handleCreate() {
    const name = newName.trim();
    if (!name || !target) return;
    const pl = createPlaylist(name);
    addToPlaylist(pl.id, target);
    setNewName('');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-bark-800/40"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-t-3xl border-t border-cream-300 bg-cream-50 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-cream-300" />
        <h2 className="font-display text-xl font-semibold text-bark-800">Add to playlist</h2>
        <p className="mb-4 truncate text-sm text-bark-600">{target.title}</p>

        <ul className="mb-4 max-h-64 space-y-2 overflow-y-auto">
          {playlists.map((pl) => {
            const contains = pl.episodeIds.includes(target.episodeId);
            return (
              <li key={pl.id}>
                <button
                  type="button"
                  onClick={() => toggle(pl.id, contains)}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
                    contains
                      ? 'border-sage-400 bg-sage-100'
                      : 'border-cream-300 bg-cream-50 hover:bg-cream-100'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-bark-800">{pl.name}</span>
                    <span className="text-xs text-bark-600">{pl.episodeIds.length} episodes</span>
                  </span>
                  <span className={`text-lg ${contains ? 'text-sage-700' : 'text-bark-400'}`}>
                    {contains ? '✓' : '＋'}
                  </span>
                </button>
              </li>
            );
          })}
          {playlists.length === 0 && (
            <li className="rounded-xl border border-dashed border-cream-300 px-4 py-3 text-sm text-bark-400">
              No playlists yet — make one below.
            </li>
          )}
        </ul>

        <div className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="New playlist name"
            className="min-w-0 flex-1 rounded-full border border-cream-400 bg-cream-50 px-4 py-2.5 text-base text-bark-800 placeholder:text-bark-400 focus:border-sage-600 focus:outline-none focus:ring-2 focus:ring-sage-200"
          />
          <button
            type="button"
            onClick={handleCreate}
            disabled={!newName.trim()}
            className="shrink-0 rounded-full bg-sage-600 px-5 py-2.5 font-semibold text-cream-50 transition-colors hover:bg-sage-700 disabled:opacity-50"
          >
            Create
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-full py-2.5 text-center font-semibold text-bark-600 hover:text-bark-800"
        >
          Done
        </button>
      </div>
    </div>
  );
}
