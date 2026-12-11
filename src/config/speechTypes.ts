/** The ONLY place speech thresholds are defined. Values in seconds. */
export type SpeechTypeId = 'prepared' | 'tableTopic';

export type SpeechType = {
  id: SpeechTypeId;
  label: string;
  green: number;
  orange: number;
  red: number;
};

export const SPEECH_TYPES: Record<SpeechTypeId, SpeechType> = {
  prepared: { id: 'prepared', label: 'Prepared Speech', green: 240, orange: 300, red: 360 },
  tableTopic: { id: 'tableTopic', label: 'Table Topic', green: 60, orange: 90, red: 120 },
};

export const SPEECH_TYPE_ORDER: SpeechTypeId[] = ['prepared', 'tableTopic'];

export const DEFAULT_SPEAKER_NAME = 'Guest Speaker';

export function isSpeechTypeId(value: unknown): value is SpeechTypeId {
  return value === 'prepared' || value === 'tableTopic';
}
