import { Mp3Encoder } from '@breezystack/lamejs';
import { describe, expect, it } from 'vitest';
import { concatSamples, downmix, encodeMp3, floatToInt16, MP3 } from './mp3';

describe('floatToInt16', () => {
  it('scales and clamps', () => {
    expect(Array.from(floatToInt16(Float32Array.from([0, 1, -1, 2, -2, 0.5])))).toEqual([0, 32767, -32768, 32767, -32768, 16383]);
  });
});

describe('downmix', () => {
  it('averages channels', () => {
    expect(Array.from(downmix([Float32Array.from([1, 0]), Float32Array.from([0, 1])]))).toEqual([0.5, 0.5]);
  });
  it('passes mono through', () => {
    const mono = Float32Array.from([0.1]);
    expect(downmix([mono])).toBe(mono);
  });
});

describe('encodeMp3', () => {
  it('produces valid MP3 frames at the speech bitrate', () => {
    const seconds = 2;
    const samples = Float32Array.from({ length: MP3.sampleRate * seconds }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 220 * i) / MP3.sampleRate));
    const parts = encodeMp3(samples, new Mp3Encoder(1, MP3.sampleRate, MP3.kbps));
    const bytes = parts.reduce((n, p) => n + p.length, 0);
    // Frame sync: 11 set bits at the start of the first frame.
    expect(parts[0][0]).toBe(0xff);
    expect(parts[0][1] & 0xe0).toBe(0xe0);
    // ~48 kbps → ~6 KB per second, allow encoder overhead.
    expect(bytes).toBeGreaterThan(seconds * 5_000);
    expect(bytes).toBeLessThan(seconds * 8_000);
  });
});

describe('concatSamples', () => {
  it('joins parts in order', () => {
    expect(Array.from(concatSamples([Float32Array.from([1, 2]), new Float32Array(0), Float32Array.from([3])]))).toEqual([1, 2, 3]);
  });
});
