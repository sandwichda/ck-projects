// Tiny namespaced localStorage helpers. All client persistence (recent searches,
// playlists, playback progress, episode-metadata cache, player prefs) goes
// through here so the key scheme lives in one place and every read/write is
// crash-safe (private-mode / disabled-storage just falls back to defaults).
//
// Audio blobs for offline download are NOT stored here — that's IndexedDB, a
// later phase. localStorage only holds small JSON.

const PREFIX = 'locast:';

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // quota exceeded or storage disabled — non-fatal, app keeps working in-memory
  }
}

export function uid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `id-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  }
}
