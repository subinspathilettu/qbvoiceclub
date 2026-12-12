# Voice Club Timer — Development Guidelines

Read `SPEC.md` first. It is the source of truth for behavior. If code and spec disagree, raise it; don't silently diverge.

## Stack (locked)

- Vite + React 18 + TypeScript (`strict: true`)
- React Router `HashRouter` (2 routes: `#/`, `#/results`), so it works on any static host
- Tailwind CSS v3 with the Voice Club design tokens in `tailwind.config.js`. Use token classes (`bg-surface-lowest`, `text-on-surface-variant`, `text-label-lg`…), not raw hex values
- Fonts via `@fontsource` (Inter, Fira Code); icons are inline SVG paths in `components/Icon.tsx` (no icon font, no CDN)
- `vite-plugin-pwa` for offline/installable
- Vitest + React Testing Library for tests
- Package manager: npm

Do not add dependencies without a clear need. Approved runtime extras: `@breezystack/lamejs` (MP3 encoding, LGPL-3.0; imported **only** in `workers/mp3Encoder.worker.ts` so it stays a separate, replaceable chunk) and `@huggingface/transformers` (on-device Whisper transcription, Apache-2.0; imported **only** in `workers/transcribe.worker.ts`). State management is React state + context. No Redux/Zustand.

## Project structure

```
src/
  config/speechTypes.ts       # ONLY place thresholds live (+ DEFAULT_SPEAKER_NAME)
  config/members.ts           # member names for the speaker picker (names only, alphabetical)
  config/voice.ts             # recording + voice-analysis thresholds
  config/about.ts             # Settings sheet details (version comes from package.json)
  domain/install.ts           # pure: installPlatform (installed / prompt / ios-safari / ios-browser / ios-inapp / manual)
  pwa/registerUpdates.ts      # SW registration (main.tsx only) → hooks/useUpdate store → UpdateNotice
  hooks/useInstall.ts         # beforeinstallprompt capture (started in main.tsx) + install()
  domain/timer.ts             # pure: signalFor, formatMs, progressFor, timerReducer
  domain/results.ts           # SpeechResult type + validators
  domain/voice.ts             # pure: rms, detectPitch, downsample (graph data only)
  domain/recording.ts         # pure: mime type pick, file names
  domain/mp3.ts               # pure: PCM → MP3 frames (encoder injected)
  workers/mp3Encoder.worker.ts # runs lamejs off the main thread
  hooks/mp3.ts                # ensureMp3(id): decode, encode in worker, cache in IndexedDB
  domain/transcribe.ts        # worker message types, transcript cleanup
  workers/transcribe.worker.ts # Whisper tiny.en via transformers.js, local files only
  hooks/transcribe.ts         # transcribe(id): decode to 16 kHz, run worker, save transcript
  scripts/fetch-transcribe-assets.mjs # predev/prebuild: model (pinned) + ORT wasm → public/transcribe/ (gitignored)
  storage/localStore.ts       # typed, versioned, safe read/write
  storage/audioStore.ts       # recordings in IndexedDB (never throws)
  hooks/TimerContext.tsx      # timer state machine, tick, persistence, fire-once alerts
  hooks/ResultsContext.tsx    # recorded times list (add/rename/remove/clear) + clip cleanup
  hooks/RecorderContext.tsx   # mic + MediaRecorder following the timer, live voice profile
  hooks/alerts.ts             # vibration + Web Audio beeps
  components/                 # Icon, AppHeader, BottomNav, UpdateNotice, InstallCard, AudioStatus, ModeTabs, TimerDial, ThresholdPills, SpeakerPicker,
                              # RecordButton, VoiceGraph, RecordingPanel, SettingsSheet, SignalCard
  pages/TimerPage.tsx, pages/ResultsPage.tsx
```

## Coding rules

1. **Logic out of components.** Timing maths, color selection and formatting are pure functions in `domain/`, each with unit tests.
2. **Timestamp-based timing only.** Compute elapsed from `Date.now()` deltas. Never increment a counter per tick.
3. **One source of thresholds:** `config/speechTypes.ts`. No magic numbers like `240` in components.
4. **Storage goes through `storage/localStore.ts`.** Use versioned keys (`vct.*.v1`), validate on read, and fall back to defaults on bad data.
5. **Alerts must degrade gracefully.** Feature-detect `navigator.vibrate` and `AudioContext`. Create/resume the AudioContext on the first user tap (the Start button) because of mobile autoplay rules.
6. **Fire alerts once.** Track the last-alerted level per speech; Stop/resume must not re-fire.
7. **Mobile first.** Design at 375 px; touch targets ≥ 48 px; no hover-only interactions; respect `env(safe-area-inset-*)`.
8. **Accessibility.** Color is always paired with a text label; AA contrast on green/yellow/red; buttons have accessible names; `aria-live="polite"` announces color changes.
9. **TypeScript:** no `any`; use union types for state (`'idle' | 'running' | 'stopped'`) and speech type ids.
10. **Components:** function components only, named exports, one component per file, props typed with `type`, not `interface`.
11. **No network calls**, analytics or CDN assets at runtime. The app must work fully offline. Transcription assets are served from `public/transcribe/` (never the Hugging Face hub or jsDelivr: keep `env.allowRemoteModels = false` and local `wasmPaths`).
12. **Confirmations:** no `window.confirm`; destructive actions use the two-tap "arm then confirm" pattern (`useArmed` in ResultsPage).

## Design tokens

The source of truth is `tailwind.config.js`, ported from the Voice Club design. Key values:
primary `#0F766E`, secondary (Save) `#B45309`, surface `#F6F8F8`, signal green `#16A34A`, yellow `#EAB308`, red `#DC2626`, each with a `-container` / `on-…-container` pair for badges and pills.
Timer digits use Fira Code (`font-timer text-timer-hero`); everything else uses Inter.

## Testing

- Unit-test the `domain/` functions: exact threshold boundaries (3:59 → none, 4:00 → green, etc.) for both speech types, and formatting.
- Test `useTimer` with fake timers: start/stop/resume/reset/save transitions, and refresh recovery.
- Test that `localStore` survives corrupt JSON.
- Run `npm test` and `npm run build` before declaring work done.

## Commands

```
npm run dev      # local dev (use --host to test on a phone over LAN; offline/install needs
                 # HTTPS or localhost; so does the microphone. Timing, alerts and storage work over plain LAN)
npm test
npm run build
npm run preview
```

**Deploy:** Netlify builds from `main` using `netlify.toml` (`npm run build`, publish `dist`). The build needs internet for the model fetch. PWA icons live in `public/` (`pwa-*.png`, `apple-touch-icon.png`), generated from `public/icon.svg`.

**Versioning:** bump the patch version in every commit with `npm version patch --no-git-tag-version` and stage `package.json` + `package-lock.json` in that same commit (1.0.0 → 1.0.1 → …). The Settings sheet shows this version.

## Out of scope for phase 1

Don't build configurable speech types, under/over-time flags, login, sync or export. Leave extension points, but no speculative code.
