import { useEffect, useState } from 'react';
import { usePlayer, usePlayerClock } from '../player/PlayerContext';
import { formatClock } from '../lib/format';

const SLEEP_OPTIONS = [15, 30, 45] as const;

function Icon({ path, className = 'h-6 w-6' }: { path: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d={path} />
    </svg>
  );
}

const PLAY = 'M8 5v14l11-7z';
const PAUSE = 'M6 5h4v14H6zM14 5h4v14h-4z';
const NEXT = 'M6 5l8.5 7L6 19zM16 5h2.5v14H16z';
const PREV = 'M18 5l-8.5 7L18 19zM5.5 5H8v14H5.5z';

function PlayPause({ playing, size = 'h-7 w-7' }: { playing: boolean; size?: string }) {
  return <Icon path={playing ? PAUSE : PLAY} className={size} />;
}

export function MiniPlayer() {
  const player = usePlayer();
  const { position, duration } = usePlayerClock();
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Tick once a second while a sleep timer is set, so the countdown updates.
  useEffect(() => {
    if (player.sleepTimerEnds == null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [player.sleepTimerEnds]);

  if (!player.current) return null;
  const { current } = player;
  const pct = duration > 0 ? (position / duration) * 100 : 0;
  const sleepLeft =
    player.sleepTimerEnds != null ? Math.max(0, Math.round((player.sleepTimerEnds - now) / 60_000)) : null;

  return (
    <>
      {/* Collapsed bar */}
      <div className="border-t border-cream-300 bg-cream-50/95 backdrop-blur">
        <div className="h-0.5 w-full bg-cream-200">
          <div className="h-full bg-clay-400" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center gap-3 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="min-w-0 flex-1 text-left"
            aria-label="Open player"
          >
            <p className="truncate font-display text-base font-semibold text-bark-800">
              {current.title}
            </p>
            <p className="truncate text-xs text-bark-600">{current.showName}</p>
          </button>
          <button
            type="button"
            onClick={() => player.skipBack()}
            aria-label="Back 15 seconds"
            className="text-bark-600 hover:text-bark-800"
          >
            <Icon path="M11 7V4l-5 5 5 5v-3a4 4 0 11-4 4H5a6 6 0 106-7z" className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={() => player.toggle()}
            aria-label={player.isPlaying ? 'Pause' : 'Play'}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-sage-600 text-cream-50 hover:bg-sage-700"
          >
            <PlayPause playing={player.isPlaying} />
          </button>
        </div>
      </div>

      {/* Expanded full player */}
      {expanded && (
        <div className="fixed inset-0 z-50 flex flex-col bg-cream-100 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="self-start text-sm font-semibold text-bark-600 hover:text-bark-800"
            aria-label="Close player"
          >
            ⌄ Close
          </button>

          <div className="flex flex-1 flex-col justify-center">
            <div className="mx-auto mb-6 flex h-40 w-40 items-center justify-center rounded-3xl bg-sage-600 text-6xl shadow-lg">
              🌼
            </div>
            <h2 className="text-center font-display text-2xl font-semibold leading-tight text-bark-800">
              {current.title}
            </h2>
            <p className="mt-1 text-center text-bark-600">{current.showName}</p>

            {/* Scrubber */}
            <div className="mt-6">
              <input
                type="range"
                min={0}
                max={duration || 0}
                value={Math.min(position, duration || 0)}
                onChange={(e) => player.seek(Number(e.target.value))}
                className="w-full accent-sage-600"
                aria-label="Seek"
              />
              <div className="flex justify-between text-xs text-bark-600">
                <span>{formatClock(position)}</span>
                <span>{formatClock(duration)}</span>
              </div>
            </div>

            {/* Transport */}
            <div className="mt-4 flex items-center justify-center gap-6">
              <button type="button" onClick={() => player.prev()} aria-label="Previous" className="text-bark-700 hover:text-bark-900">
                <Icon path={PREV} className="h-8 w-8" />
              </button>
              <button type="button" onClick={() => player.skipBack()} aria-label="Back 15s" className="text-bark-700 hover:text-bark-900">
                <Icon path="M11 7V4l-5 5 5 5v-3a4 4 0 11-4 4H5a6 6 0 106-7z" className="h-8 w-8" />
              </button>
              <button
                type="button"
                onClick={() => player.toggle()}
                aria-label={player.isPlaying ? 'Pause' : 'Play'}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-sage-600 text-cream-50 shadow-lg hover:bg-sage-700"
              >
                <PlayPause playing={player.isPlaying} size="h-9 w-9" />
              </button>
              <button type="button" onClick={() => player.skipForward()} aria-label="Forward 30s" className="text-bark-700 hover:text-bark-900">
                <Icon path="M13 7V4l5 5-5 5v-3a4 4 0 104 4h2a6 6 0 11-6-7z" className="h-8 w-8" />
              </button>
              <button type="button" onClick={() => player.next()} aria-label="Next" className="text-bark-700 hover:text-bark-900">
                <Icon path={NEXT} className="h-8 w-8" />
              </button>
            </div>

            {/* Speed + sleep timer */}
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => player.cycleRate()}
                className="rounded-full border border-sage-400 px-4 py-2 text-sm font-semibold text-sage-700 hover:bg-sage-100"
              >
                {player.rate}× speed
              </button>
              {sleepLeft != null ? (
                <button
                  type="button"
                  onClick={() => player.setSleepTimer(null)}
                  className="rounded-full border border-clay-400 bg-clay-100 px-4 py-2 text-sm font-semibold text-clay-700"
                >
                  💤 {sleepLeft} min · cancel
                </button>
              ) : (
                <div className="flex gap-1">
                  {SLEEP_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => player.setSleepTimer(m)}
                      className="rounded-full border border-cream-400 px-3 py-2 text-sm font-semibold text-bark-600 hover:bg-cream-200"
                    >
                      💤{m}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Up next */}
          {player.queue.length > player.index + 1 && (
            <div className="mt-4 max-h-40 overflow-y-auto">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-bark-400">
                Up next
              </p>
              <ul className="space-y-1">
                {player.queue.slice(player.index + 1).map((ep, i) => (
                  <li key={ep.episodeId}>
                    <button
                      type="button"
                      onClick={() => player.playQueue(player.queue, player.index + 1 + i)}
                      className="block w-full truncate rounded-lg px-3 py-2 text-left text-sm text-bark-700 hover:bg-cream-200"
                    >
                      {ep.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </>
  );
}
