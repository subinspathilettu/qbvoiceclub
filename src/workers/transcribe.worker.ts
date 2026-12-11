/// <reference lib="webworker" />
// On-device speech-to-text with Whisper tiny.en. The model and ONNX runtime are served by this app
// under ./transcribe/ (see scripts/fetch-transcribe-assets.mjs); remote model downloads are disabled.
import {
  env,
  pipeline,
  WhisperTextStreamer,
  type AutomaticSpeechRecognitionPipeline,
} from '@huggingface/transformers';
import type { TranscribeRequest, TranscribeResponse } from '../domain/transcribe';

const post = (msg: TranscribeResponse) => self.postMessage(msg);

let asrPromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

function loadModel(baseUrl: string): Promise<AutomaticSpeechRecognitionPipeline> {
  if (asrPromise) return asrPromise;
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  // Must be a path, not a full URL: transformers.js skips its local-file lookup for http(s) URLs.
  env.localModelPath = `${new URL(baseUrl).pathname}models/`;
  const wasm = env.backends.onnx.wasm;
  if (wasm) wasm.wasmPaths = { mjs: `${baseUrl}ort/ort-wasm-simd-threaded.mjs`, wasm: `${baseUrl}ort/ort-wasm-simd-threaded.wasm` };

  // Download progress across all model files (bytes), reported as one percentage.
  const files = new Map<string, { loaded: number; total: number }>();
  asrPromise = pipeline('automatic-speech-recognition', 'whisper-tiny.en', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (p: unknown) => {
      const e = p as { status?: string; file?: string; loaded?: number; total?: number };
      if (e.status !== 'progress' || !e.file || !e.total) return;
      files.set(e.file, { loaded: e.loaded ?? 0, total: e.total });
      let loaded = 0;
      let total = 0;
      files.forEach((f) => {
        loaded += f.loaded;
        total += f.total;
      });
      post({ type: 'loading', percent: Math.round((loaded / total) * 100) });
    },
  }) as Promise<AutomaticSpeechRecognitionPipeline>;
  asrPromise.catch(() => {
    asrPromise = null;
  });
  return asrPromise;
}

self.onmessage = async (e: MessageEvent<TranscribeRequest>) => {
  const { id, samples, baseUrl } = e.data;
  try {
    const asr = await loadModel(baseUrl);
    post({ type: 'started', id });
    let partial = '';
    // The ASR pipeline's tokenizer is a WhisperTokenizer at runtime; the pipeline type is broader.
    const tokenizer = asr.tokenizer as ConstructorParameters<typeof WhisperTextStreamer>[0];
    const streamer = new WhisperTextStreamer(tokenizer, {
      skip_prompt: true,
      callback_function: (text: string) => {
        partial += text;
        post({ type: 'partial', id, text: partial });
      },
    });
    const output = await asr(samples, { chunk_length_s: 30, stride_length_s: 5, streamer });
    const text = (Array.isArray(output) ? output.map((o) => o.text).join(' ') : output.text).trim();
    post({ type: 'done', id, text });
  } catch (err) {
    post({ type: 'error', id, message: err instanceof Error ? err.message : String(err) });
  }
};
