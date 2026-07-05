import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { formatDuration } from '../lib/format';
import type { ScoredEpisode } from '../types';

// Lightweight hand-rolled swipe deck (no gesture/animation dependency — the spec
// notes the value is in the ranking, not the swipe physics). Drag the top card:
// right past the threshold = queue, left = skip, a tap (no drag) = open details.
const THRESHOLD = 90;
const STACK = 3; // how many cards deep to render for depth

export function SwipeDeck({
  episodes,
  playlistName,
  onSave,
  onDetails,
}: {
  episodes: ScoredEpisode[];
  playlistName: string;
  onSave: (ep: ScoredEpisode) => void;
  onDetails: (ep: ScoredEpisode) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState<null | 'left' | 'right'>(null);
  const [queuedFlash, setQueuedFlash] = useState(false);
  const start = useRef({ x: 0, y: 0 });
  const moved = useRef(false);

  if (idx >= episodes.length) {
    return (
      <div className="flex h-[26rem] flex-col items-center justify-center rounded-3xl border border-dashed border-cream-300 text-center">
        <div className="mb-3 text-4xl" aria-hidden>
          🌾
        </div>
        <p className="font-display text-xl font-semibold text-bark-800">
          That's the whole meadow
        </p>
        <p className="mt-1 text-sm text-bark-600">You've been through all {episodes.length}.</p>
        <button
          type="button"
          onClick={() => setIdx(0)}
          className="mt-4 rounded-full border border-sage-400 px-5 py-2 font-semibold text-sage-700 hover:bg-sage-100"
        >
          ↺ Start over
        </button>
      </div>
    );
  }

  const top = episodes[idx];

  function commit(dir: 'left' | 'right') {
    setLeaving(dir);
    if (dir === 'right') {
      onSave(top);
      setQueuedFlash(true);
      window.setTimeout(() => setQueuedFlash(false), 1100);
    }
    window.setTimeout(() => {
      setIdx((i) => i + 1);
      setDrag({ x: 0, y: 0 });
      setLeaving(null);
    }, 230);
  }

  function onDown(e: ReactPointerEvent) {
    if (leaving) return;
    start.current = { x: e.clientX, y: e.clientY };
    moved.current = false;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e: ReactPointerEvent) {
    if (!dragging) return;
    const x = e.clientX - start.current.x;
    const y = e.clientY - start.current.y;
    if (Math.abs(x) > 6 || Math.abs(y) > 6) moved.current = true;
    setDrag({ x, y });
  }
  function onUp() {
    if (!dragging) return;
    setDragging(false);
    if (!moved.current) {
      onDetails(top);
      setDrag({ x: 0, y: 0 });
      return;
    }
    if (drag.x > THRESHOLD) commit('right');
    else if (drag.x < -THRESHOLD) commit('left');
    else setDrag({ x: 0, y: 0 });
  }

  const topTransform = leaving
    ? `translateX(${leaving === 'right' ? '120vw' : '-120vw'}) rotate(${leaving === 'right' ? 24 : -24}deg)`
    : `translate(${drag.x}px, ${drag.y}px) rotate(${drag.x / 18}deg)`;
  const cueOpacity = Math.min(1, Math.abs(drag.x) / THRESHOLD);

  return (
    <div>
      <div className="relative h-[26rem] select-none">
        {episodes.slice(idx, idx + STACK).map((ep, i) => {
          const isTop = i === 0;
          const style = isTop
            ? {
                transform: topTransform,
                transition: dragging ? 'none' : 'transform 0.24s ease-out',
                touchAction: 'none' as const,
                zIndex: 30,
              }
            : {
                transform: `translateY(${i * 10}px) scale(${1 - i * 0.04})`,
                transition: 'transform 0.2s ease-out',
                zIndex: 30 - i,
              };
          return (
            <article
              key={ep.episodeId}
              style={style}
              onPointerDown={isTop ? onDown : undefined}
              onPointerMove={isTop ? onMove : undefined}
              onPointerUp={isTop ? onUp : undefined}
              onPointerCancel={isTop ? onUp : undefined}
              className="absolute inset-0 flex flex-col rounded-3xl border border-cream-300 bg-cream-50 p-5 shadow-[0_8px_24px_rgba(110,93,75,0.15)]"
            >
              {isTop && (
                <>
                  <span
                    className="pointer-events-none absolute left-4 top-4 rounded-lg border-2 border-clay-600 px-2 py-0.5 text-sm font-bold uppercase tracking-wide text-clay-600"
                    style={{ opacity: drag.x < 0 ? cueOpacity : 0, transform: 'rotate(-12deg)' }}
                  >
                    Skip ✕
                  </span>
                  <span
                    className="pointer-events-none absolute right-4 top-4 rounded-lg border-2 border-sage-600 px-2 py-0.5 text-sm font-bold uppercase tracking-wide text-sage-700"
                    style={{ opacity: drag.x > 0 ? cueOpacity : 0, transform: 'rotate(12deg)' }}
                  >
                    ＋ Save
                  </span>
                </>
              )}
              <h3 className="font-display mt-6 text-2xl font-semibold leading-tight text-bark-800">
                {ep.title}
              </h3>
              <p className="mt-1 text-sm text-bark-600">
                <span aria-hidden>🌿</span> {ep.showName} · {formatDuration(ep.durationSeconds)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-xs text-sage-800">
                  relevance <strong>{ep.relevance.toFixed(2)}</strong>
                </span>
                <span className="rounded-full bg-clay-100 px-2.5 py-0.5 text-xs text-clay-700">
                  quality <strong>{ep.qualitySignal.toFixed(2)}</strong>
                </span>
              </div>
              <p className="font-display mt-3 border-l-2 border-sage-200 pl-3 text-[15px] italic leading-relaxed text-bark-600">
                {ep.justification}
              </p>
              <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-bark-600">
                {ep.description}
              </p>
              <p className="mt-auto pt-3 text-center text-xs text-bark-400">tap for details</p>
            </article>
          );
        })}
      </div>

      {/* Controls + counter (also drive the deck for non-touch use) */}
      <div className="mt-5 flex items-center justify-center gap-5">
        <button
          type="button"
          onClick={() => commit('left')}
          aria-label="Skip"
          className="flex h-14 w-14 items-center justify-center rounded-full border border-clay-400 text-2xl text-clay-600 hover:bg-clay-100"
        >
          ✕
        </button>
        <button
          type="button"
          onClick={() => onDetails(top)}
          className="rounded-full border border-cream-400 px-4 py-2 text-sm font-semibold text-bark-600 hover:bg-cream-200"
        >
          Details
        </button>
        <button
          type="button"
          onClick={() => commit('right')}
          aria-label={`Save to ${playlistName} playlist`}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-600 text-2xl text-cream-50 shadow-sm hover:bg-sage-700"
        >
          ＋
        </button>
      </div>
      <p className="mt-3 text-center text-xs text-bark-400">
        {idx + 1} of {episodes.length}
        {queuedFlash && (
          <span className="ml-2 font-semibold text-sage-700">saved to “{playlistName}” ✓</span>
        )}
      </p>
      <p className="mt-1 text-center text-xs text-bark-400">
        swipe right to add to your <span className="font-semibold">{playlistName}</span> playlist
      </p>
    </div>
  );
}
