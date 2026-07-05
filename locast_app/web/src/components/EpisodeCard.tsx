import { useState } from 'react';
import { useLibrary } from '../context/LibraryContext';
import { usePlayer } from '../player/PlayerContext';
import { formatDuration } from '../lib/format';
import type { EpisodeMeta, ScoredEpisode } from '../types';

function ScorePill({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs ${tone}`}>
      {label} <strong className="font-semibold">{value.toFixed(2)}</strong>
    </span>
  );
}

function PlayGlyph({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

interface EpisodeCardProps {
  ep: ScoredEpisode | EpisodeMeta;
  rank?: number;
  onPlay: () => void;
  onAdd: (ep: EpisodeMeta) => void;
  onRemove?: () => void;
}

function isScored(ep: ScoredEpisode | EpisodeMeta): ep is ScoredEpisode {
  return 'combinedScore' in ep;
}

export function EpisodeCard({ ep, rank, onPlay, onAdd, onRemove }: EpisodeCardProps) {
  const player = usePlayer();
  const { getProgress } = useLibrary();
  const [expanded, setExpanded] = useState(false);

  const active = player.isCurrent(ep.episodeId);
  const playing = active && player.isPlaying;
  const prog = getProgress(ep.episodeId);
  const pct =
    prog && prog.duration > 0 ? Math.min(100, (prog.position / prog.duration) * 100) : 0;

  return (
    <li className="rounded-2xl border border-cream-300 bg-cream-50/90 p-4 shadow-[0_2px_10px_rgba(110,93,75,0.08)] sm:p-5">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => (active ? player.toggle() : onPlay())}
          aria-label={playing ? 'Pause' : 'Play'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-cream-50 shadow-sm transition-colors ${
            active ? 'bg-clay-600 hover:bg-clay-700' : 'bg-sage-600 hover:bg-sage-700'
          }`}
        >
          <PlayGlyph playing={playing} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            {rank != null && (
              <span className="font-display text-lg font-semibold text-clay-600">{rank}</span>
            )}
            <h3 className="font-display text-lg font-semibold leading-snug text-bark-800 sm:text-xl">
              {ep.title}
            </h3>
          </div>
          <p className="mt-0.5 text-sm text-bark-600">
            <span aria-hidden>🌿</span> {ep.showName} · {formatDuration(ep.durationSeconds)}
          </p>
        </div>
      </div>

      {pct > 0 && (
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-cream-200">
          <div className="h-full rounded-full bg-clay-400" style={{ width: `${pct}%` }} />
        </div>
      )}

      {isScored(ep) && (
        <div className="mt-3 flex flex-wrap gap-2">
          <ScorePill label="relevance" value={ep.relevance} tone="bg-sage-100 text-sage-800" />
          <ScorePill label="quality" value={ep.qualitySignal} tone="bg-clay-100 text-clay-700" />
          <ScorePill label="combined" value={ep.combinedScore} tone="bg-butter-200 text-bark-800" />
        </div>
      )}

      {isScored(ep) && (
        <p className="font-display mt-3 border-l-2 border-sage-200 pl-3 text-[15px] italic leading-relaxed text-bark-600">
          {ep.justification}
        </p>
      )}

      {ep.description && (
        <div className="mt-3 text-sm leading-relaxed text-bark-600">
          <p className={expanded ? '' : 'line-clamp-2'}>{ep.description}</p>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-1 text-xs font-semibold text-sage-700 hover:text-sage-800"
          >
            {expanded ? 'Show less' : 'Show more'}
          </button>
        </div>
      )}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => onAdd(ep)}
          className="rounded-full border border-sage-400 px-3 py-1.5 text-sm font-semibold text-sage-700 transition-colors hover:bg-sage-100"
        >
          ＋ Playlist
        </button>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="rounded-full border border-clay-400 px-3 py-1.5 text-sm font-semibold text-clay-600 transition-colors hover:bg-clay-100"
          >
            Remove
          </button>
        )}
      </div>
    </li>
  );
}
