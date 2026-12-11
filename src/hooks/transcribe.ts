import { cleanTranscript, TRANSCRIBE_SAMPLE_RATE, type TranscribeResponse, type TranscriptState } from '../domain/transcribe';
import { getClip, putClip } from '../storage/audioStore';
import { decodeToMono } from './decodeAudio';

/** One worker for the session, so the model loads only once. */
let worker: Worker | null = null;
const listeners = new Map<string, (msg: TranscribeResponse) => void>();
/** Transcriptions run one at a time. */
let queue: Promise<unknown> = Promise.resolve();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('../workers/transcribe.worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<TranscribeResponse>) => {
    const msg = e.data;
    // Model download progress goes to whoever is waiting.
    if (msg.type === 'loading') listeners.forEach((l) => l(msg));
    else listeners.get(msg.id)?.(msg);
  };
  return worker;
}

export function transcriptionSupported(): boolean {
  return typeof Worker !== 'undefined' && typeof OfflineAudioContext !== 'undefined' && typeof WebAssembly !== 'undefined';
}

/** A transcript saved earlier for this recording, if any. */
export async function savedTranscript(id: string): Promise<string | null> {
  return (await getClip(id))?.transcript ?? null;
}

/**
 * Transcribe a saved recording on the device and store the text with it.
 * `onState` receives download progress, partial text and the final result.
 */
export function transcribe(id: string, onState: (s: TranscriptState) => void): Promise<void> {
  const job = queue.then(async () => {
    try {
      const clip = await getClip(id);
      if (!clip) throw new Error('The recording is no longer on this device.');
      if (clip.transcript !== undefined) return onState({ status: 'done', text: clip.transcript });

      onState({ status: 'transcribing', partial: '' });
      const samples = await decodeToMono(clip.blob, TRANSCRIBE_SAMPLE_RATE);
      const text = await new Promise<string>((resolve, reject) => {
        listeners.set(id, (msg) => {
          if (msg.type === 'loading') onState({ status: 'loading', percent: msg.percent });
          else if (msg.type === 'started') onState({ status: 'transcribing', partial: '' });
          else if (msg.type === 'partial') onState({ status: 'transcribing', partial: cleanTranscript(msg.text) });
          else if (msg.type === 'done') resolve(cleanTranscript(msg.text));
          else if (msg.type === 'error') reject(new Error(msg.message));
        });
        const baseUrl = new URL('transcribe/', document.baseURI).href;
        getWorker().postMessage({ id, samples, baseUrl }, [samples.buffer]);
      });
      // Only keep it if the result still exists.
      const latest = await getClip(id);
      if (latest) await putClip(id, { ...latest, transcript: text });
      onState({ status: 'done', text });
    } catch (err) {
      onState({ status: 'error', message: err instanceof Error ? err.message : 'Transcription failed.' });
    } finally {
      listeners.delete(id);
    }
  });
  queue = job;
  return job;
}
