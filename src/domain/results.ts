import { isSpeechTypeId, type SpeechTypeId } from '../config/speechTypes';
import { isRecord } from '../storage/localStore';
import type { VoiceSummary } from './voice';

export type SpeechResult = {
  id: string;
  /** May be '' — displayed as the default speaker name. */
  speakerName: string;
  speechType: SpeechTypeId;
  elapsedMs: number;
  /** ISO timestamp. */
  savedAt: string;
  /** Present when a voice recording was saved with this result (audio itself lives in IndexedDB). */
  audio?: AudioMeta;
};

export type AudioMeta = {
  mimeType: string;
  bytes: number;
  durationMs: number;
  summary: VoiceSummary;
};

function isVoiceSummary(value: unknown): value is VoiceSummary {
  return (
    isRecord(value) &&
    (value.pitchRangeSemitones === null || typeof value.pitchRangeSemitones === 'number') &&
    (value.variation === null || value.variation === 'monotone' || value.variation === 'some' || value.variation === 'varied') &&
    typeof value.pauses === 'number' &&
    typeof value.avgLoudness === 'number'
  );
}

function isAudioMeta(value: unknown): value is AudioMeta {
  return (
    isRecord(value) &&
    typeof value.mimeType === 'string' &&
    typeof value.bytes === 'number' &&
    typeof value.durationMs === 'number' &&
    isVoiceSummary(value.summary)
  );
}

export function isSpeechResult(value: unknown): value is SpeechResult {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.speakerName === 'string' &&
    isSpeechTypeId(value.speechType) &&
    typeof value.elapsedMs === 'number' &&
    Number.isFinite(value.elapsedMs) &&
    value.elapsedMs >= 0 &&
    typeof value.savedAt === 'string' &&
    (value.audio === undefined || isAudioMeta(value.audio))
  );
}

export function isSpeechResultList(value: unknown): value is SpeechResult[] {
  return Array.isArray(value) && value.every(isSpeechResult);
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
