import { VOICE } from '../config/voice';

/** Loudness and pitch sampled at a fixed interval while recording. */
export type VoiceProfile = {
  intervalMs: number;
  /** RMS loudness, 0–1, one per sample. */
  loudness: number[];
  /** Pitch in Hz, or null when silent/unvoiced. */
  pitchHz: (number | null)[];
};

export type Variation = 'monotone' | 'some' | 'varied';

export type VoiceSummary = {
  /** Spread of pitch (10th–90th percentile) in semitones; null when there was too little voiced speech. */
  pitchRangeSemitones: number | null;
  variation: Variation | null;
  pauses: number;
  /** Mean RMS over non-silent samples, 0–1. */
  avgLoudness: number;
};

export const VARIATION_LABEL: Record<Variation, string> = {
  monotone: 'Monotone',
  some: 'Some variation',
  varied: 'Varied',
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

function percentile(sorted: number[], p: number): number {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function variationFor(semitones: number): Variation {
  if (semitones < VOICE.monotoneBelowSemitones) return 'monotone';
  if (semitones < VOICE.variedFromSemitones) return 'some';
  return 'varied';
}

/** Minimum voiced samples (1 s) before a pitch range is meaningful. */
const MIN_VOICED_MS = 1000;

export function summarizeProfile(profile: VoiceProfile): VoiceSummary {
  const voiced = profile.pitchHz.filter((p): p is number => p !== null).sort((a, b) => a - b);
  let pitchRangeSemitones: number | null = null;
  if (voiced.length * profile.intervalMs >= MIN_VOICED_MS) {
    const low = percentile(voiced, 0.1);
    const high = percentile(voiced, 0.9);
    pitchRangeSemitones = Math.round(12 * Math.log2(high / low) * 10) / 10;
  }

  const pauseSamples = Math.ceil(VOICE.pauseMs / profile.intervalMs);
  let pauses = 0;
  let run = 0;
  let spoken = false;
  let loudSum = 0;
  let loudCount = 0;
  for (const level of profile.loudness) {
    if (level < VOICE.silenceRms) {
      run++;
      // Count a pause once, only between speech (not leading silence).
      if (run === pauseSamples && spoken) pauses++;
    } else {
      run = 0;
      spoken = true;
      loudSum += level;
      loudCount++;
    }
  }
  // Trailing silence after the speech ended is not a pause.
  if (run >= pauseSamples && spoken && pauses > 0) pauses--;

  return {
    pitchRangeSemitones,
    variation: pitchRangeSemitones === null ? null : variationFor(pitchRangeSemitones),
    pauses,
    avgLoudness: loudCount ? loudSum / loudCount : 0,
  };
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

/** Plain-text summary for screen readers and the caption under the saved graph. */
export function describeSummary(s: VoiceSummary): string {
  const parts: string[] = [];
  if (s.pitchRangeSemitones === null || s.variation === null) parts.push('Not enough speech to measure pitch');
  else parts.push(`Pitch range ${s.pitchRangeSemitones.toFixed(1)} semitones (${VARIATION_LABEL[s.variation]})`);
  parts.push(s.pauses === 1 ? '1 pause' : `${s.pauses} pauses`);
  if (s.avgLoudness > 0) parts.push(`average level ${Math.round(20 * Math.log10(s.avgLoudness))} dB`);
  return parts.join(' · ');
}
