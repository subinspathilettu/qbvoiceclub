# Voice Club Timer

A speech timer for Voice Club meetings: green / yellow / red signals for each speech type, recorded times, and optional on-device voice recording with a loudness/pitch graph, MP3 export and transcription. It installs to the home screen and works fully offline.

**Live app:** https://qbvoiceclub.netlify.app/

Behaviour is specified in [`SPEC.md`](SPEC.md); development guidelines are in [`CLAUDE.md`](CLAUDE.md).

## Tech stack

**Core**
- [React 18](https://react.dev) + [TypeScript](https://www.typescriptlang.org) (strict mode)
- [Vite](https://vite.dev) for the dev server and builds
- [React Router](https://reactrouter.com) with `HashRouter` (two routes: `#/` and `#/results`), so it runs on any static host
- State: React state and context (no state library)

**UI**
- [Tailwind CSS 3](https://tailwindcss.com) with the Voice Club design tokens in `tailwind.config.js`
- Inter and Fira Code fonts, self-hosted via [`@fontsource`](https://fontsource.org)
- Icons as inline SVG (`src/components/Icon.tsx`), with no icon font or CDN

**Platform features**
- Installable PWA with offline support and update prompts: [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app)
- Voice recording: the browser's `MediaRecorder`, plus the Web Audio API for the live voice graph and alert beeps
- Storage: `localStorage` for results and timer state (versioned `vct.*.v1` keys), IndexedDB for recordings
- MP3 conversion: [`@breezystack/lamejs`](https://www.npmjs.com/package/@breezystack/lamejs) in a Web Worker
- Speech-to-text: [`@huggingface/transformers`](https://huggingface.co/docs/transformers.js) running Whisper tiny.en on the device, in a Web Worker. The model is served from the app's own site, so no audio leaves the device.

**Testing:** [Vitest](https://vitest.dev) + [React Testing Library](https://testing-library.com/docs/react-testing-library/intro) (jsdom)

**Hosting:** [Netlify](https://www.netlify.com), which builds and deploys from `main` (`netlify.toml`) to [qbvoiceclub.netlify.app](https://qbvoiceclub.netlify.app/)

There is no backend, login or analytics. The app makes no network calls at runtime, and all data stays on the device.

## Getting started

Requires Node.js and npm.

```sh
npm install
npm run dev        # local dev server (add -- --host to test on a phone over LAN)
npm test           # run the tests
npm run build      # production build to dist/
npm run preview    # serve the production build
```

`npm run dev` and `npm run build` first download the transcription model and runtime into `public/transcribe/` (gitignored), so the first run needs an internet connection.

The microphone and offline/install features need HTTPS or `localhost`. Timing, alerts and storage also work over plain LAN.
