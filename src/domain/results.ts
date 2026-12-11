import { isSpeechTypeId, type SpeechTypeId } from '../config/speechTypes';
import { isRecord } from '../storage/localStore';

export type SpeechResult = {
  id: string;
  /** May be '' — displayed as the default speaker name. */
  speakerName: string;
  speechType: SpeechTypeId;
  elapsedMs: number;
  /** ISO timestamp. */
  savedAt: string;
};

export function isSpeechResult(value: unknown): value is SpeechResult {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.speakerName === 'string' &&
    isSpeechTypeId(value.speechType) &&
    typeof value.elapsedMs === 'number' &&
    Number.isFinite(value.elapsedMs) &&
    value.elapsedMs >= 0 &&
    typeof value.savedAt === 'string'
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
