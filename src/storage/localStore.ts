/** Typed, versioned localStorage access. Never throws; bad data falls back to defaults. */

export const STORAGE_KEYS = {
  results: 'vct.results.v1',
  timer: 'vct.timer.v1',
  /** True while a voice recording is in progress (to explain a lost recording after reload). */
  recording: 'vct.recording.v1',
} as const;

export function readJson<T>(key: string, validate: (value: unknown) => value is T, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return validate(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable (e.g. private mode): the app keeps working in memory.
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
