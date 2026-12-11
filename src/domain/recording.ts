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
