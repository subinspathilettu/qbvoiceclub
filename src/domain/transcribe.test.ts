import { describe, expect, it } from 'vitest';
import { cleanTranscript } from './transcribe';

describe('cleanTranscript', () => {
  it('collapses whitespace and trims', () => {
    expect(cleanTranscript('  Good evening   everyone.\n Today  ')).toBe('Good evening everyone. Today');
  });
  it('drops Whisper non-speech markers', () => {
    expect(cleanTranscript('[BLANK_AUDIO] Hello [MUSIC] world (silence)')).toBe('Hello world');
    expect(cleanTranscript('[BLANK_AUDIO]')).toBe('');
  });
});
