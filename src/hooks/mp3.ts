import { downmix, MP3 } from '../domain/mp3';
import { getClip, putClip } from '../storage/audioStore';

/** One conversion per recording at a time. */
const inFlight = new Map<string, Promise<Blob | null>>();

async function decodeToMono(blob: Blob): Promise<Float32Array> {
  // An offline context at the MP3 rate makes decodeAudioData resample for us.
  const ctx = new OfflineAudioContext(1, 1, MP3.sampleRate);
  const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return downmix(channels);
}

function encodeInWorker(samples: Float32Array): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../workers/mp3Encoder.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ ok: boolean; blob?: Blob; error?: string }>) => {
      worker.terminate();
      if (e.data.ok && e.data.blob) resolve(e.data.blob);
      else reject(new Error(e.data.error ?? 'MP3 encoding failed'));
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage({ samples, sampleRate: MP3.sampleRate }, [samples.buffer]);
  });
}

/**
 * The recording as MP3, converting it once and caching it next to the original in IndexedDB.
 * Resolves to null when the clip is missing or the browser can't convert it.
 */
export function ensureMp3(id: string): Promise<Blob | null> {
  const existing = inFlight.get(id);
  if (existing) return existing;
  const job = (async () => {
    try {
      const clip = await getClip(id);
      if (!clip) return null;
      if (clip.mp3) return clip.mp3;
      if (typeof Worker === 'undefined' || typeof OfflineAudioContext === 'undefined') return null;
      const mp3 = await encodeInWorker(await decodeToMono(clip.blob));
      // The result may have been deleted while converting; only cache if it still exists.
      if (await getClip(id)) await putClip(id, { ...clip, mp3 });
      return mp3;
    } catch {
      return null;
    } finally {
      inFlight.delete(id);
    }
  })();
  inFlight.set(id, job);
  return job;
}
