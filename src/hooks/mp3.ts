import { concatSamples, MP3 } from '../domain/mp3';
import { getClip, putClip } from '../storage/audioStore';
import { decodeToMono } from './decodeAudio';

/** One conversion per recording at a time. */
const inFlight = new Map<string, Promise<Blob | null>>();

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
      if (clip.blob.type === 'audio/mpeg') return clip.blob; // joined parts are MP3 already
      if (typeof Worker === 'undefined' || typeof OfflineAudioContext === 'undefined') return null;
      const mp3 = await encodeInWorker(await decodeToMono(clip.blob, MP3.sampleRate));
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

/**
 * Join the parts of one speech (each Stop closes the mic) into a single MP3. Where the browser
 * can't decode or encode, the parts are glued byte-wise, which most players play only in part.
 */
export async function joinParts(parts: Blob[]): Promise<Blob> {
  try {
    if (typeof Worker === 'undefined' || typeof OfflineAudioContext === 'undefined') throw new Error('unsupported');
    const decoded: Float32Array[] = [];
    for (const part of parts) decoded.push(await decodeToMono(part, MP3.sampleRate));
    return await encodeInWorker(concatSamples(decoded));
  } catch {
    return new Blob(parts, { type: parts[0].type });
  }
}
