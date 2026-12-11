import { downmix } from '../domain/mp3';

/** Decode a recording to mono PCM at `sampleRate` (an offline context makes decodeAudioData resample). */
export async function decodeToMono(blob: Blob, sampleRate: number): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, 1, sampleRate);
  const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return downmix(channels);
}
