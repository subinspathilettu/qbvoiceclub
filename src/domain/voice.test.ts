import { describe, expect, it } from 'vitest';
import { VOICE } from '../config/voice';
import {
  detectPitch,
  downsample,
  maxOf,
  medianOrNull,
  rms,
} from './voice';

const RATE = 48_000;
const sine = (hz: number, amp = 0.3, n = VOICE.fftSize) =>
  Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / RATE));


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
