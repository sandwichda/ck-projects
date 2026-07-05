import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLibrary } from '../context/LibraryContext';
import { readJSON, writeJSON } from '../lib/storage';
import type { EpisodeMeta } from '../types';

// The Player is the global audio engine: a single <audio> element that keeps
// playing as you switch tabs, auto-advances through a queue, mirrors to the
// lock screen / car controls via MediaSession, and resumes each episode where
// you left off. It persists progress through the Library.
//
// State is split across two contexts on purpose:
//   - PlayerContext   — track / queue / playing / rate / sleep timer. Changes
//                       rarely, so episode-card lists subscribing to it stay calm.
//   - PlayerClockContext — position / duration. Ticks ~4×/s; only the player UI
//                       (mini-player + scrubber) subscribes, so big card lists
//                       don't re-render on every tick.

export const PLAYBACK_RATES = [1, 1.25, 1.5, 1.75, 2] as const;
const SKIP_BACK_SECONDS = 15;
const SKIP_FORWARD_SECONDS = 30;
const RESUME_MIN_SECONDS = 15;
const RESUME_MAX_FRACTION = 0.97;
const SAVE_INTERVAL_MS = 5000;

interface PlayerValue {
  current: EpisodeMeta | null;
  queue: EpisodeMeta[];
  index: number;
  isPlaying: boolean;
  rate: number;
  sleepTimerEnds: number | null; // epoch ms, or null when off
  play: (ep: EpisodeMeta) => void;
  playQueue: (eps: EpisodeMeta[], startIndex?: number) => void;
  enqueue: (ep: EpisodeMeta) => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (seconds: number) => void;
  skip: (delta: number) => void;
  skipBack: () => void;
  skipForward: () => void;
  cycleRate: () => void;
  setSleepTimer: (minutes: number | null) => void;
  isCurrent: (id: string) => boolean;
}

interface ClockValue {
  position: number;
  duration: number;
}

const PlayerContext = createContext<PlayerValue | null>(null);
const PlayerClockContext = createContext<ClockValue | null>(null);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const library = useLibrary();
  // Library callbacks change identity across renders; reach them through a ref so
  // the once-only audio listener effect never needs to re-bind.
  const libRef = useRef(library);
  libRef.current = library;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  if (!audioRef.current && typeof Audio !== 'undefined') {
    audioRef.current = new Audio();
    audioRef.current.preload = 'metadata';
  }

  const [current, setCurrent] = useState<EpisodeMeta | null>(null);
  const [queue, setQueue] = useState<EpisodeMeta[]>([]);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState<number>(() => readJSON<number>('rate', 1));
  const [sleepTimerEnds, setSleepTimerEnds] = useState<number | null>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  // Refs the audio event listeners read, so they can stay bound once.
  const currentRef = useRef<EpisodeMeta | null>(null);
  const queueRef = useRef<EpisodeMeta[]>([]);
  const indexRef = useRef(0);
  const rateRef = useRef(rate);
  const pendingSeekRef = useRef(0);
  const lastSaveRef = useRef(0);
  const sleepTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  currentRef.current = current;
  queueRef.current = queue;
  indexRef.current = index;
  rateRef.current = rate;

  const persistProgress = useCallback((complete = false) => {
    const a = audioRef.current;
    const ep = currentRef.current;
    if (!a || !ep) return;
    const pos = complete && a.duration ? a.duration : a.currentTime;
    libRef.current.saveProgress(ep.episodeId, pos, a.duration || 0);
  }, []);

  const load = useCallback((ep: EpisodeMeta, autoplay: boolean) => {
    const a = audioRef.current;
    if (!a) return;
    libRef.current.cacheEpisode(ep);
    const saved = libRef.current.getProgress(ep.episodeId);
    pendingSeekRef.current =
      saved &&
      saved.position >= RESUME_MIN_SECONDS &&
      (!saved.duration || saved.position < saved.duration * RESUME_MAX_FRACTION)
        ? saved.position
        : 0;
    a.src = ep.audioUrl;
    a.load();
    a.playbackRate = rateRef.current;
    setCurrent(ep);
    setPosition(pendingSeekRef.current);
    setDuration(ep.durationSeconds || 0);
    if (autoplay) void a.play().catch(() => undefined);
  }, []);

  const playQueue = useCallback(
    (eps: EpisodeMeta[], startIndex = 0) => {
      if (eps.length === 0) return;
      const i = Math.max(0, Math.min(startIndex, eps.length - 1));
      setQueue(eps);
      setIndex(i);
      load(eps[i], true);
    },
    [load],
  );

  const play = useCallback((ep: EpisodeMeta) => playQueue([ep], 0), [playQueue]);

  // Add to the end of the queue (swipe-right in the deck). If nothing is playing,
  // start it immediately; otherwise it plays after the current queue drains.
  const enqueue = useCallback(
    (ep: EpisodeMeta) => {
      if (!currentRef.current) {
        playQueue([ep], 0);
        return;
      }
      libRef.current.cacheEpisode(ep);
      setQueue((prev) => [...prev, ep]);
    },
    [playQueue],
  );

  const next = useCallback(() => {
    const q = queueRef.current;
    const i = indexRef.current;
    if (i < q.length - 1) {
      const ni = i + 1;
      setIndex(ni);
      load(q[ni], true);
    } else {
      audioRef.current?.pause();
    }
  }, [load]);

  const prev = useCallback(() => {
    const a = audioRef.current;
    if (a && a.currentTime > 3) {
      a.currentTime = 0;
      return;
    }
    const i = indexRef.current;
    if (i > 0) {
      const pi = i - 1;
      setIndex(pi);
      load(queueRef.current[pi], true);
    } else if (a) {
      a.currentTime = 0;
    }
  }, [load]);

  const toggle = useCallback(() => {
    const a = audioRef.current;
    if (!a || !currentRef.current) return;
    if (a.paused) void a.play().catch(() => undefined);
    else a.pause();
  }, []);

  const seek = useCallback((seconds: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, seconds);
    setPosition(a.currentTime);
  }, []);

  const skip = useCallback((delta: number) => {
    const a = audioRef.current;
    if (!a) return;
    const target = Math.max(0, Math.min((a.currentTime || 0) + delta, a.duration || Infinity));
    a.currentTime = target;
    setPosition(target);
  }, []);

  const skipBack = useCallback(() => skip(-SKIP_BACK_SECONDS), [skip]);
  const skipForward = useCallback(() => skip(SKIP_FORWARD_SECONDS), [skip]);

  const cycleRate = useCallback(() => {
    const i = PLAYBACK_RATES.indexOf(rateRef.current as (typeof PLAYBACK_RATES)[number]);
    const nextRate = PLAYBACK_RATES[(i + 1) % PLAYBACK_RATES.length];
    rateRef.current = nextRate;
    if (audioRef.current) audioRef.current.playbackRate = nextRate;
    setRate(nextRate);
    writeJSON('rate', nextRate);
  }, []);

  const setSleepTimer = useCallback((minutes: number | null) => {
    if (sleepTimeoutRef.current) {
      clearTimeout(sleepTimeoutRef.current);
      sleepTimeoutRef.current = null;
    }
    if (minutes == null) {
      setSleepTimerEnds(null);
      return;
    }
    const ms = minutes * 60_000;
    setSleepTimerEnds(Date.now() + ms);
    sleepTimeoutRef.current = setTimeout(() => {
      audioRef.current?.pause();
      setSleepTimerEnds(null);
      sleepTimeoutRef.current = null;
    }, ms);
  }, []);

  const isCurrent = useCallback((id: string) => currentRef.current?.episodeId === id, []);

  // Bind audio element listeners exactly once.
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;

    const onTime = () => {
      setPosition(a.currentTime);
      const now = Date.now();
      if (now - lastSaveRef.current > SAVE_INTERVAL_MS) {
        lastSaveRef.current = now;
        persistProgress();
      }
    };
    const onLoaded = () => {
      setDuration(a.duration || 0);
      if (pendingSeekRef.current > 0) {
        a.currentTime = pendingSeekRef.current;
        pendingSeekRef.current = 0;
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => {
      setIsPlaying(false);
      persistProgress();
    };
    const onEnded = () => {
      persistProgress(true);
      next();
    };
    const onPageHide = () => persistProgress();

    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onLoaded);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('ended', onEnded);
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onPageHide);

    return () => {
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onLoaded);
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('ended', onEnded);
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onPageHide);
    };
  }, [next, persistProgress]);

  // Lock-screen / car controls. Refresh metadata + handlers when the track changes.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!current) {
      navigator.mediaSession.metadata = null;
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: current.title,
        artist: current.showName,
        album: 'Locast',
        artwork: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => toggle());
      navigator.mediaSession.setActionHandler('pause', () => toggle());
      navigator.mediaSession.setActionHandler('previoustrack', () => prev());
      navigator.mediaSession.setActionHandler('nexttrack', () => next());
      navigator.mediaSession.setActionHandler('seekbackward', () => skipBack());
      navigator.mediaSession.setActionHandler('seekforward', () => skipForward());
    } catch {
      // Some browsers reject unsupported actions — ignore.
    }
  }, [current, toggle, prev, next, skipBack, skipForward]);

  useEffect(() => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    }
  }, [isPlaying]);

  const playerValue = useMemo<PlayerValue>(
    () => ({
      current,
      queue,
      index,
      isPlaying,
      rate,
      sleepTimerEnds,
      play,
      playQueue,
      enqueue,
      toggle,
      next,
      prev,
      seek,
      skip,
      skipBack,
      skipForward,
      cycleRate,
      setSleepTimer,
      isCurrent,
    }),
    [
      current,
      queue,
      index,
      isPlaying,
      rate,
      sleepTimerEnds,
      play,
      playQueue,
      enqueue,
      toggle,
      next,
      prev,
      seek,
      skip,
      skipBack,
      skipForward,
      cycleRate,
      setSleepTimer,
      isCurrent,
    ],
  );

  const clockValue = useMemo<ClockValue>(() => ({ position, duration }), [position, duration]);

  return (
    <PlayerContext.Provider value={playerValue}>
      <PlayerClockContext.Provider value={clockValue}>{children}</PlayerClockContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within a PlayerProvider');
  return ctx;
}

export function usePlayerClock(): ClockValue {
  const ctx = useContext(PlayerClockContext);
  if (!ctx) throw new Error('usePlayerClock must be used within a PlayerProvider');
  return ctx;
}
