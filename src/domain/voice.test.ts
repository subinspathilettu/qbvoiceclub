import { describe, expect, it } from 'vitest';
import { VOICE } from '../config/voice';
import {
  describeSummary,
  detectPitch,
  downsample,
  maxOf,
  medianOrNull,
  rms,
  summarizeProfile,
  variationFor,
  type VoiceProfile,
} from './voice';

const RATE = 48_000;
const sine = (hz: number, amp = 0.3, n = VOICE.fftSize) =>
  Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / RATE));

function profile(loudness: number[], pitchHz: (number | null)[]): VoiceProfile {
  return { intervalMs: 100, loudness, pitchHz };
}

describe('rms', () => {
  it('is 0 for empty or silent input', () => {
    expect(rms([])).toBe(0);
    expect(rms(new Float32Array(100))).toBe(0);
  });
  it('is amp/√2 for a sine', () => {
    expect(rms(sine(200, 0.5))).toBeCloseTo(0.5 / Math.SQRT2, 2);
  });
});

describe('detectPitch', () => {
  it.each([100, 120, 220, 350])('finds %i Hz within ±3 Hz', (hz) => {
    const p = detectPitch(sine(hz), RATE);
    expect(p).not.toBeNull();
    expect(Math.abs((p as number) - hz)).toBeLessThan(3);
  });
  it('returns null for silence', () => {
    expect(detectPitch(new Float32Array(VOICE.fftSize), RATE)).toBeNull();
  });
  it('returns null for noise', () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const noise = Float32Array.from({ length: VOICE.fftSize }, () => 0.3 * rand());
    expect(detectPitch(noise, RATE)).toBeNull();
  });
});

describe('variationFor', () => {
  it.each([
    [0, 'monotone'],
    [3.9, 'monotone'],
    [4, 'some'],
    [7.9, 'some'],
    [8, 'varied'],
    [15, 'varied'],
  ])('%f semitones -> %s', (st, expected) => {
    expect(variationFor(st)).toBe(expected);
  });
});

describe('summarizeProfile', () => {
  it('needs at least 1 s of voiced speech for a pitch range', () => {
    const s = summarizeProfile(profile(Array(9).fill(0.1), Array(9).fill(150)));
    expect(s.pitchRangeSemitones).toBeNull();
    expect(s.variation).toBeNull();
  });

  it('measures an octave spread as 12 semitones (varied)', () => {
    const pitches = [...Array(10).fill(100), ...Array(10).fill(200)];
    const s = summarizeProfile(profile(Array(20).fill(0.1), pitches));
    expect(s.pitchRangeSemitones).toBeCloseTo(12, 0);
    expect(s.variation).toBe('varied');
  });

  it('calls a flat voice monotone', () => {
    const s = summarizeProfile(profile(Array(30).fill(0.1), Array(30).fill(140)));
    expect(s.pitchRangeSemitones).toBe(0);
    expect(s.variation).toBe('monotone');
  });

  it('counts pauses of ≥1.5 s between speech, not leading or trailing silence', () => {
    const talk = Array(10).fill(0.1);
    const pause = Array(15).fill(0);
    const short = Array(14).fill(0);
    const loud = [...pause, ...talk, ...pause, ...talk, ...short, ...talk, ...pause, ...talk, ...pause];
    const s = summarizeProfile(profile(loud, loud.map(() => null)));
    expect(s.pauses).toBe(2);
    expect(s.avgLoudness).toBeCloseTo(0.1);
  });
});

describe('downsample', () => {
  it('keeps short series as-is', () => {
    expect(downsample([1, 2, 3], 10, maxOf)).toEqual([1, 2, 3]);
  });
  it('combines buckets', () => {
    expect(downsample([1, 5, 2, 2, 9, 0], 3, maxOf)).toEqual([5, 2, 9]);
    expect(downsample([null, 100, 120, null], 2, medianOrNull)).toEqual([100, 120]);
    expect(downsample([null, null], 1, medianOrNull)).toEqual([null]);
  });
});

describe('describeSummary', () => {
  it('reads as plain text', () => {
    expect(describeSummary({ pitchRangeSemitones: 6.04, variation: 'some', pauses: 1, avgLoudness: 0.1 })).toBe(
      'Pitch range 6.0 semitones (Some variation) · 1 pause · average level -20 dB',
    );
    expect(describeSummary({ pitchRangeSemitones: null, variation: null, pauses: 0, avgLoudness: 0 })).toBe(
      'Not enough speech to measure pitch · 0 pauses',
    );
  });
});
