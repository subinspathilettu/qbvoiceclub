/// <reference lib="webworker" />
// Encodes mono PCM to MP3 off the main thread. lamejs (LGPL-3.0) is loaded only here, as its own chunk.
import { Mp3Encoder } from '@breezystack/lamejs';
import { encodeMp3, MP3 } from '../domain/mp3';

type Request = { samples: Float32Array; sampleRate: number };

self.onmessage = (e: MessageEvent<Request>) => {
  try {
    const { samples, sampleRate } = e.data;
    const parts = encodeMp3(samples, new Mp3Encoder(1, sampleRate, MP3.kbps));
    self.postMessage({ ok: true, blob: new Blob(parts as BlobPart[], { type: 'audio/mpeg' }) });
  } catch (err) {
    self.postMessage({ ok: false, error: String(err) });
  }
};
