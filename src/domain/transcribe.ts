/** Messages between the app and the transcription worker. */

/** Whisper expects 16 kHz mono audio. */
export const TRANSCRIBE_SAMPLE_RATE = 16_000;

export type TranscribeRequest = { id: string; samples: Float32Array; baseUrl: string };

export type TranscribeResponse =
  | { type: 'loading'; percent: number }
  | { type: 'started'; id: string }
  | { type: 'partial'; id: string; text: string }
  | { type: 'done'; id: string; text: string }
  | { type: 'error'; id: string; message: string };

export type TranscriptState =
  | { status: 'idle' }
  | { status: 'loading'; percent: number }
  | { status: 'transcribing'; partial: string }
  | { status: 'done'; text: string }
  | { status: 'error'; message: string };

/** Tidy Whisper output for display: collapse whitespace, drop blank-audio markers. */
export function cleanTranscript(text: string): string {
  return text
    .replace(/\[(BLANK_AUDIO|MUSIC|NOISE|SILENCE)\]|\((silence|music)\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
