/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';

/**
 * onnxruntime-web references its own WASM files, so Vite would emit a 27 MB copy. The transcription
 * worker loads the runtime from transcribe/ort/ instead, so drop the unused emitted copies.
 */
const dropBundledOrtWasm: Plugin = {
  name: 'drop-bundled-ort-wasm',
  apply: 'build',
  generateBundle(_options, bundle) {
    for (const name of Object.keys(bundle)) if (/ort-wasm-simd-threaded[^/]*\.wasm$/.test(name)) delete bundle[name];
  },
};

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    dropBundledOrtWasm,
    VitePWA({
      // A new version waits until the user taps Reload in the UpdateNotice (src/pwa/registerUpdates.ts).
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Voice Club — Speech Timer',
        short_name: 'Voice Club',
        description: 'Speech timer for the office voice club',
        theme_color: '#0F766E',
        background_color: '#F6F8F8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        id: './',
        scope: './',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
      workbox: {
        // App shell + the small ONNX runtime loader. The speech model and runtime WASM under
        // transcribe/ are cached by transformers.js on first use, so they're not precached here.
        globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});
