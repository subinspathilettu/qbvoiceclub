import { VOICE } from '../config/voice';

/** Loudness and pitch sampled at a fixed interval while recording. */
export type VoiceProfile = {
  intervalMs: number;
  /** RMS loudness, 0–1, one per sample. */
  loudness: number[];
  /** Pitch in Hz, or null when silent/unvoiced. */
  pitchHz: (number | null)[];
};

export function emptyProfile(intervalMs: number = VOICE.sampleIntervalMs): VoiceProfile {
  return { intervalMs, loudness: [], pitchHz: [] };
}

export function rms(samples: ArrayLike<number>): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

/**
 * Pitch by normalized autocorrelation over the speaking-voice band.
 * Returns null for silence or when no lag correlates clearly enough.
 */
export function detectPitch(samples: ArrayLike<number>, sampleRate: number): number | null {
  if (rms(samples) < VOICE.silenceRms) return null;
  const n = samples.length;
  const minLag = Math.floor(sampleRate / VOICE.maxPitchHz);
  const maxLag = Math.min(Math.ceil(sampleRate / VOICE.minPitchHz), n - 1);
  if (maxLag <= minLag) return null;

  const corr = new Float64Array(maxLag + 2);
  for (let lag = minLag - 1; lag <= maxLag + 1 && lag < n; lag++) {
    let num = 0;
    let e1 = 0;
    let e2 = 0;
    for (let i = 0; i + lag < n; i++) {
      const a = samples[i];
      const b = samples[i + lag];
      num += a * b;
      e1 += a * a;
      e2 += b * b;
    }
    corr[lag] = e1 && e2 ? num / Math.sqrt(e1 * e2) : 0;
  }

  // The first strong local peak is the fundamental (later peaks are its multiples).
  const globalMax = Math.max(...Array.from(corr.subarray(minLag, maxLag + 1)));
  if (globalMax < VOICE.minClarity) return null;
  let best = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (corr[lag] >= globalMax * 0.9 && corr[lag] >= corr[lag - 1] && corr[lag] >= corr[lag + 1]) {
      best = lag;
      break;
    }
  }
  if (best < 0) return null;

  // Parabolic interpolation around the peak for sub-sample accuracy.
  const y0 = corr[best - 1];
  const y1 = corr[best];
  const y2 = corr[best + 1];
  const denom = y0 - 2 * y1 + y2;
  const shift = denom !== 0 ? (0.5 * (y0 - y2)) / denom : 0;
  return sampleRate / (best + shift);
}

/** Reduce a series to at most `buckets` values, combining each bucket with `pick`. */
export function downsample<T, R>(values: T[], buckets: number, pick: (bucket: T[]) => R): R[] {
  if (values.length <= buckets) return values.map((v) => pick([v]));
  const out: R[] = [];
  for (let i = 0; i < buckets; i++) {
    const start = Math.floor((i * values.length) / buckets);
    const end = Math.max(Math.floor(((i + 1) * values.length) / buckets), start + 1);
    out.push(pick(values.slice(start, end)));
  }
  return out;
}

export function maxOf(bucket: number[]): number {
  return bucket.reduce((m, v) => (v > m ? v : m), 0);
}

/** Median of the non-null values in a bucket, or null if none. */
export function medianOrNull(bucket: (number | null)[]): number | null {
  const v = bucket.filter((x): x is number => x !== null).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : null;
}

export function isVoiceProfile(value: unknown): value is VoiceProfile {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.intervalMs === 'number' &&
    Array.isArray(p.loudness) &&
    Array.isArray(p.pitchHz) &&
    p.loudness.length === p.pitchHz.length
  );
}

