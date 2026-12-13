/** Pure MP3 encoding helpers (the encoder is injected so this stays testable and library-agnostic). */

/** lamejs is typed as returning Uint8Array but actually returns Int8Array; both carry the same bytes. */
type Bytes = Uint8Array | Int8Array;

export type Mp3EncoderLike = {
  encodeBuffer(left: Int16Array): Bytes;
  flush(): Bytes;
};

const toUint8 = (b: Bytes) => new Uint8Array(b.buffer, b.byteOffset, b.length).slice();

/** MP3 settings for speech: mono, 24 kHz, 48 kbps (~2.2 MB per 6 min). */
export const MP3 = { sampleRate: 24_000, kbps: 48, frameSamples: 1152 } as const;

export function floatToInt16(samples: Float32Array): Int16Array {
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

/** Average all channels into one. */
export function downmix(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0];
  const out = new Float32Array(channels[0].length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  return out;
}

/** Join decoded parts end to end. */
export function concatSamples(parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export function encodeMp3(samples: Float32Array, encoder: Mp3EncoderLike): Uint8Array[] {
  const pcm = floatToInt16(samples);
  const parts: Uint8Array[] = [];
  for (let i = 0; i < pcm.length; i += MP3.frameSamples) {
    const chunk = encoder.encodeBuffer(pcm.subarray(i, i + MP3.frameSamples));
    if (chunk.length) parts.push(toUint8(chunk));
  }
  const end = encoder.flush();
  if (end.length) parts.push(toUint8(end));
  return parts;
}
