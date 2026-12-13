# Voice Club Timer — Phase 1 Specification

Internal office mobile web app for the voice club's **Timer** role.
Phase 1 scope: **speech timing**, plus optional on-device **voice recording** with a loudness/pitch graph (§3.3). No speech scoring or voice statistics are shown.

---

## 1. Users & context

- **Primary user:** the club member acting as Timer during a meeting.
- **Device:** the Timer's own phone (portrait), held up so the speaker can see the screen color.
- **Network:** must work offline once loaded (meeting rooms may have poor Wi-Fi).
- **No login.** No backend. One device = one meeting log.

## 2. Speech types (fixed, not configurable in phase 1)

| Speech type     | Green  | Yellow | Red    |
|-----------------|--------|--------|--------|
| Prepared Speech | 4:00   | 5:00   | 6:00   |
| Table Topic     | 1:00   | 1:30   | 2:00   |

Rules:
- Color changes when elapsed time **reaches** the threshold (`elapsed >= threshold`).
- Before green: neutral (no signal) background.
- After red: stays red. No "beyond red" state, no disqualification logic.
- The thresholds live in one constants file (`src/config/speechTypes.ts`) and nowhere else.

## 3. Screens

> Visual design: **Voice Club** (light theme, teal primary). Tokens are in `tailwind.config.js`.

### 3.1 Timer screen (`#/`)

Top to bottom:
1. **Header:** "Voice Club" with the tagline "Find your voice. Own the stage." A Settings (gear) button sits top right on every screen; see **Settings sheet** below.
2. **Mode tabs** (pill segmented control): Prepared Speech / Table Topic. The other tab is disabled while running; switching while stopped resets the clock.
3. **Timer card:** circular progress ring (fills toward red, colored by signal), status badge (`Ready` / `Running` / `Paused` / `Green · Target` / `Yellow · Warning` / `Red · Time Up`), `mm:ss` digits, mode label, an **audio status line** just below the ring (§3.3), and three threshold pills. A **record button** (mic, accessible name "Record audio") sits at the left edge of the timer card, vertically centered on the dial (§3.3). A **color card button** (icon of a hand holding up a card, accessible name "Show color card") sits at the right edge of the timer card, vertically centered on the dial; the card in the icon takes the current stage's color (dark before green).
4. **Speaker pill:** "Select speaker (optional)" or "Speaker: <name>". Opens the Select Speaker sheet.
5. **Controls:** `Start` (`Resume` when paused), `Stop`, `Reset`; `Save to Recorded Times` (full width); save feedback message.
6. **Bottom nav:** Timer | Recorded Times.

**Signal display:** by default the color shows on the ring and the badge. The badge always carries a text label, so color is never the only cue.

**Settings sheet** (gear button, top right of the header on both screens):
- Opens a bottom sheet titled "Settings" showing the app **version** (from `package.json`, injected at build time), **Contact us** (name and a `mailto:` link), and the **copyright** line "© <year> Voice Club. All rights reserved."
- Values live in `src/config/about.ts`. Closes with the × button, Escape, or a tap on the backdrop. No settings are editable in phase 1.

**Color card** (color card button in the timer card, always available in every state):
- Tapping it opens a full-screen card in the current stage's color (neutral grey before green). It covers every other element, bottom nav included.
- While open, the card follows the live stage: it changes from green to yellow to red as each threshold is reached.
- It shows only the stage name ("NO SIGNAL" / "GREEN" / "YELLOW" / "RED") on a contrasting pill, plus a "Tap to close" hint. It shows no digits.
- Tapping anywhere on the card closes it. The timer keeps running underneath.

**Control behavior:**

| State    | Start / Resume | Stop          | Reset                | Save                                    |
|----------|----------------|---------------|----------------------|-----------------------------------------|
| Idle     | starts clock   | disabled      | no-op                | disabled                                |
| Running  | disabled       | pauses clock  | clears to 00:00      | disabled                                |
| Stopped  | resumes clock  | disabled      | clears to 00:00      | saves (≥ 1 s), clears name, resets      |

Reset keeps the speaker name and speech type. No confirmation is asked (per design).

**Select Speaker sheet** (bottom sheet):
- Search box plus the member list from `src/config/members.ts` (alphabetical, names only).
- First option, "Guest Speaker (not on the list)", clears the selection. Speakers can only be chosen from the list; there is no free-text name and **no manual time entry**.
- Tapping a name selects it and closes the sheet.

**Alerts at each color change:** vibration (1/2/3 pulses for green/yellow/red) and a Web Audio beep (1/2/3 beeps), each firing **once** per threshold per speech, including across Stop/Resume and page reload. The beep is always on (no mute control in phase 1). Vibration is silently skipped where unsupported (iOS Safari).

### 3.2 Recorded Times screen (`#/results`)

- Header shows the count ("3 speeches"). Newest first; rows are numbered.
- Each row: speaker name (or "Guest Speaker"), speech type · time saved (`HH:mm`), elapsed `mm:ss`. **Time only**, with no under/over flag.
- **Change speaker** (person icon): opens the same Select Speaker sheet.
- **Delete** (bin): two-tap confirm ("Delete?") that expires after 3 s.
- **Clear all:** two-tap confirm ("Tap again to clear all").
- Empty state: "No speeches timed yet."

### 3.3 Voice recording

- **Microphone permission is requested on the first tap of the record button**, never on load. On load the app only reads the current permission state (no prompt, where the Permissions API exists) so a mic blocked earlier shows crossed out straight away. Recording stays **off by default** on every load.
- The mic button at the left-center of the timer card arms recording; tap again to disarm. Arming asks for mic permission and closes the mic again at once: **the microphone is only open while the timer runs** (so the phone isn't held in recording mode between speeches). Locked while the timer runs.
- The button is **icon only**: grey **struck-through mic** = off; **red mic** = on (a pulsing red dot while recording); faded struck-through mic = no microphone access (permission denied, HTTPS missing or unsupported browser). Tapping the crossed mic explains why and retries. Its accessible name carries the state ("Record audio, on", "Record audio, microphone not available"). The **audio status line** below the timer ring gives the stage in plain text (no background; grey when off, red when armed/recording): `Audio off` / `Connecting mic…` / `Audio ready` / `● Recording` (red, pulsing dot) / `Rec paused` / `Mic blocked` / `No mic` (HTTPS missing or unsupported browser). It is announced politely to screen readers.
- When armed, recording follows the timer: Start / Resume → open the mic and record a part, Stop → end the part and close the mic, **Save** → the parts are joined into one clip (one part is kept as recorded; several are decoded and joined into one MP3) → the clip is saved with the result ("Saved 05:12 with recording for …"), **Reset** / mode switch → discarded. It stays armed for the next speaker.
- **Live voice graph** (timer card, between dial and pills, only while armed): the last 20 s as loudness bars with a pitch line (log scale, 75–400 Hz).
- **Recorded Times:** rows with a recording get a "Play recording · mm:ss" bar. Expanding it shows the full voice graph (playhead follows playback; tap to seek), audio controls, **Share MP3** (system share sheet; hidden where the device can't share files) and **Download MP3**. Recordings are converted to **MP3** (mono, 24 kHz, 48 kbps, ~2.2 MB per 6 min) in a background worker right after saving and cached; older recordings convert when first opened ("Preparing MP3…"). If a device can't convert, the original recording is offered instead. Playback uses the MP3 once it's ready (the original until then). Opening a recording switches the iPhone audio session to playback (and pauses the beep audio), so the first play isn't silent.
- **Transcribe** (third button beside Share/Download): converts the recording to English text **on the device** with Whisper tiny.en (no audio leaves the phone). The first use downloads the speech model and runtime (~56 MB) from this app's own site, with a progress percentage; after that it works offline. Text streams in while transcribing; the finished transcript is saved with the recording, shown in a "Transcript" box with **Copy**, and the button reads "Transcribed". Errors show "Couldn't transcribe: …" and the button becomes **Retry**. Hidden where the browser lacks Web Workers/WebAssembly.
- Mic access needs **HTTPS or localhost**; elsewhere the button is crossed out and explains why. A reload mid-speech loses the in-progress recording ("Recording stopped: the page was reloaded."); the timer itself continues.
- Deleting a result (or Clear all) deletes its audio.

## 4. Data & persistence

- Stored in **localStorage**: `vct.results.v1` (results), `vct.timer.v1` (live timer), `vct.recording.v1` (a recording is in progress).
- Recordings are stored in **IndexedDB** (`vct-audio`, store `clips`, keyed by result id): `{ blob, profile, mp3?, transcript? }`, where `mp3` is the converted copy for sharing, `transcript` the saved text, and `profile` is loudness + pitch sampled every 100 ms. Opus/WebM (Chrome) or MP4/AAC (Safari) at 32 kbps (~1.5 MB per 6 min); a speech recorded in several parts (Stop/Resume) is stored as the joined MP3.
- Result shape:
  ```ts
  type SpeechResult = {
    id: string;            // crypto.randomUUID()
    speakerName: string;   // may be ''
    speechType: 'prepared' | 'tableTopic';
    elapsedMs: number;
    savedAt: string;       // ISO timestamp
    audio?: {              // only when a recording was saved
      mimeType: string; bytes: number; durationMs: number;
    };
  };
  ```
- A running timer **survives a page refresh**: persist `startedAt` and `accumulatedMs` while running.
- Corrupt or unknown storage data is discarded safely, without crashing.

## 5. Timing accuracy

- Elapsed time = `accumulatedMs + (Date.now() - startedAt)`. Never count interval ticks.
- The UI refreshes via `requestAnimationFrame` or a 250 ms interval. Display precision is whole seconds.
- Correct after the phone is locked/backgrounded and resumed (the timestamp-based maths handles this).

## 6. Non-functional

- **Mobile-first:** 360–430 px wide portrait; touch targets ≥ 48 px; usable one-handed.
- **PWA:** installable, offline via service worker (`vite-plugin-pwa`). **Updates:** a new version downloads in the background (checked on launch and whenever the app returns to the foreground) and waits; an iOS-style alert (centered card, "New Version Available", "Reload to get the latest version of Voice Club.", **Later** | **Reload**) applies it; Later hides it until the next launch. The alert is hidden while a speech is timed or recorded (timer not idle) and appears once the timer is reset or the result saved. Fonts (Inter, Fira Code) are self-hosted via `@fontsource`; icons are inline SVG.
- **Hosting & install:** deployed on **Netlify** over HTTPS (`netlify.toml`; every push to `main` redeploys). Manifest has 192/512 PNG icons, a maskable 512 icon and an `apple-touch-icon` (180, opaque) plus iOS web-app meta tags. **Settings → Install app** card (app icon, "Install Voice Club", "Opens full screen from your home screen and works offline"): an **Install app** button where the browser offers a native prompt (Android/desktop Chrome, Edge). Otherwise numbered steps for this browser. **iPhone/iPad Safari**: 1. Tap Share (toolbar, or under ••• on iOS 26), 2. Add to Home Screen (under "View More" if hidden), 3. Add. **Other iOS browsers** (Chrome, Firefox, Edge…) get the same steps with Share in the address bar. Both also show "No Add to Home Screen? Open this page in Safari" with **Copy link**. **iOS in-app browsers** (Instagram, Facebook, LinkedIn…, which can't install) are told to open the page in Safari, with the link and **Copy link**. Elsewhere: open the browser menu, then Install app / Add to Home screen. The card is hidden when the app already runs installed. **Install popup:** on launch in a browser that can install (native prompt, any iPhone/iPad browser, or a phone/tablet browser menu; not desktop browsers without a prompt), a bottom sheet invites the user to add the app to the home screen ("Add Voice Club to your home screen to open it in one tap at every meeting.") with the same Install card, and a small, low-emphasis **Not now** text link below it. Not now, Escape or tapping outside closes it for this visit; it shows again on the next visit. It waits while a speech is timed or recorded and never shows in the installed app.
- **Accessibility:** color is never the only signal for the Timer. The digits and a text label ("GREEN" / "YELLOW" / "RED") are shown as well. WCAG AA contrast on all backgrounds.
- **Browsers:** latest Chrome Android and Safari iOS.
- **No analytics, no external calls.** Internal app. (The transcription model is fetched from Hugging Face at **build time** by `scripts/fetch-transcribe-assets.mjs` and served by the app itself.)

## 7. Out of scope (phase 1)

Other roles (Ah-counter, Grammarian), meeting agenda, configurable speech types, under/over-time rules, multi-device sync, login, export of results (sharing an individual audio recording is in scope, §3.3).

## 8. Acceptance checklist

- [ ] Prepared Speech turns green at 4:00, yellow at 5:00, red at 6:00.
- [ ] Table Topic turns green at 1:00, yellow at 1:30, red at 2:00.
- [ ] Vibration + beep fire once at each change.
- [ ] The color card button shows a full-screen card in the current stage's color that updates live; tapping it closes it.
- [ ] Start / Stop / Reset / Save behave per the table in §3.1.
- [ ] Speaker can be picked from the member list before saving and changed in Results; no selection shows "Guest Speaker".
- [ ] Results persist across refresh; Clear all empties the list.
- [ ] Timer stays accurate after the screen is locked for 1 minute.
- [ ] Works offline after first load.
- [ ] Recording is off on load; when armed the mic opens on Start/Resume and closes on Stop, the parts are joined, is saved with the result, and is discarded on Reset.
- [ ] Live voice graph moves while speaking; the saved graph's playhead follows playback; Share MP3 / Download MP3 deliver a playable MP3.
