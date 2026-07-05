import { usePlayer } from '../player/PlayerContext';
import { formatDuration } from '../lib/format';
import type { EpisodeMeta, ScoredEpisode } from '../types';

function isScored(ep: ScoredEpisode | EpisodeMeta): ep is ScoredEpisode {
  return 'combinedScore' in ep;
}

// Full-detail bottom sheet, opened by tapping a deck card. Shows the untruncated
// description and the play / queue / add-to-playlist actions.
export function EpisodeDetailSheet({
  target,
  onClose,
  onAdd,
}: {
  target: ScoredEpisode | EpisodeMeta | null;
  onClose: () => void;
  onAdd: (ep: EpisodeMeta) => void;
}) {
  const player = usePlayer();
  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-bark-800/40" onClick={onClose}>
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border-t border-cream-300 bg-cream-50 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-cream-300" />
        <h2 className="font-display text-2xl font-semibold leading-tight text-bark-800">
          {target.title}
        </h2>
        <p className="mt-1 text-sm text-bark-600">
          <span aria-hidden>🌿</span> {target.showName} · {formatDuration(target.durationSeconds)}
        </p>

        {isScored(target) && (
          <>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-xs text-sage-800">
                relevance <strong>{target.relevance.toFixed(2)}</strong>
              </span>
              <span className="rounded-full bg-clay-100 px-2.5 py-0.5 text-xs text-clay-700">
                quality <strong>{target.qualitySignal.toFixed(2)}</strong>
              </span>
              <span className="rounded-full bg-butter-200 px-2.5 py-0.5 text-xs text-bark-800">
                combined <strong>{target.combinedScore.toFixed(2)}</strong>
              </span>
            </div>
            <p className="font-display mt-3 border-l-2 border-sage-200 pl-3 text-[15px] italic leading-relaxed text-bark-600">
              {target.justification}
            </p>
          </>
        )}

        {target.description && (
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-bark-600">
            {target.description}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              player.play(target);
              onClose();
            }}
            className="rounded-full bg-sage-600 px-5 py-2.5 font-semibold text-cream-50 hover:bg-sage-700"
          >
            ▶ Play now
          </button>
          <button
            type="button"
            onClick={() => player.enqueue(target)}
            className="rounded-full border border-sage-400 px-5 py-2.5 font-semibold text-sage-700 hover:bg-sage-100"
          >
            ▸ Add to queue
          </button>
          <button
            type="button"
            onClick={() => onAdd(target)}
            className="rounded-full border border-sage-400 px-5 py-2.5 font-semibold text-sage-700 hover:bg-sage-100"
          >
            ＋ Playlist
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-full py-2.5 text-center font-semibold text-bark-600 hover:text-bark-800"
        >
          Close
        </button>
      </div>
    </div>
  );
}
