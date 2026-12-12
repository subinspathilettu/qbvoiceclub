import type { SpeechResult } from './results';

/** Preferred recording formats: Opus/WebM (Chrome, Firefox), then MP4/AAC (Safari). */
const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'] as const;

export function pickMimeType(isSupported: (mime: string) => boolean): string | null {
  return MIME_CANDIDATES.find((m) => isSupported(m)) ?? null;
}

export function extensionFor(mime: string): string {
  if (mime.startsWith('audio/mpeg')) return 'mp3';
  return mime.startsWith('audio/mp4') ? 'm4a' : 'webm';
}

export type RecorderStatus = 'off' | 'arming' | 'armed' | 'recording' | 'paused';
/** Microphone access: 'pending' until the first tap on the record button asks for it. */
export type MicPermission = 'pending' | 'granted' | 'denied' | 'unsupported';

export type AudioStageTone = 'muted' | 'ready' | 'live';
export type AudioStage = { label: string; tone: AudioStageTone };

/** Text for the audio status label on the timer dial. */
export function audioStage(status: RecorderStatus, mic: MicPermission): AudioStage {
  if (mic === 'unsupported') return { label: 'No mic', tone: 'muted' };
  if (mic === 'denied' && status === 'off') return { label: 'Mic blocked', tone: 'muted' };
  switch (status) {
    case 'off':
      return { label: 'Audio off', tone: 'muted' };
    case 'arming':
      return { label: 'Connecting mic…', tone: 'muted' };
    case 'armed':
      return { label: 'Audio ready', tone: 'ready' };
    case 'recording':
      return { label: 'Recording', tone: 'live' };
    case 'paused':
      return { label: 'Rec paused', tone: 'ready' };
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

/** e.g. `voice-club_jane-doe_2026-12-11_1405.webm` (local time). */
export function audioFileName(result: Pick<SpeechResult, 'speakerName' | 'savedAt'>, mime: string): string {
  const slug =
    result.speakerName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'guest';
  const d = new Date(result.savedAt);
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `voice-club_${slug}_${stamp}.${extensionFor(mime)}`;
}
