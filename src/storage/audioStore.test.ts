import { describe, expect, it } from 'vitest';
import { clearClips, deleteClip, getClip, putClip } from './audioStore';

describe('audioStore without IndexedDB', () => {
  it('resolves safely instead of throwing', async () => {
    expect(typeof indexedDB).toBe('undefined');
    const clip = { blob: new Blob(['x']), profile: { intervalMs: 100, loudness: [], pitchHz: [] } };
    await expect(putClip('a', clip)).resolves.toBe(false);
    await expect(getClip('a')).resolves.toBeNull();
    await expect(deleteClip('a')).resolves.toBe(false);
    await expect(clearClips()).resolves.toBe(false);
  });
});
