// Puts the on-device transcription assets in public/transcribe/ so the app serves them itself
// (no CDN at runtime). Runs before `dev` and `build`; skips files that are already present.
//   - Whisper tiny.en (Apache-2.0), quantized, pinned to a revision, from Hugging Face (build time only)
//   - ONNX Runtime Web WASM files, copied from node_modules
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'transcribe');

const MODEL_REPO = 'onnx-community/whisper-tiny.en';
const MODEL_REVISION = '794207fec2761281fe63a23a94b7e9f53a4efbc1';
const MODEL_DIR = join(out, 'models', 'whisper-tiny.en');
const MODEL_FILES = [
  'config.json',
  'generation_config.json',
  'preprocessor_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/encoder_model_quantized.onnx',
  'onnx/decoder_model_merged_quantized.onnx',
];
const ORT_FILES = ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs'];

const present = (p) => existsSync(p) && statSync(p).size > 0;

for (const f of ORT_FILES) {
  const dest = join(out, 'ort', f);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(join(root, 'node_modules', 'onnxruntime-web', 'dist', f), dest);
}

for (const f of MODEL_FILES) {
  const dest = join(MODEL_DIR, f);
  if (present(dest)) continue;
  mkdirSync(dirname(dest), { recursive: true });
  const url = `https://huggingface.co/${MODEL_REPO}/resolve/${MODEL_REVISION}/${f}`;
  process.stdout.write(`transcribe assets: downloading ${f}… `);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download ${url}: ${res.status}`);
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  console.log('done');
}
