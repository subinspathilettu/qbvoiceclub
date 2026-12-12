import { describe, expect, it } from 'vitest';
import { audioFileName, audioStage, extensionFor, pickMimeType } from './recording';
import { isSpeechResult } from './results';

describe('pickMimeType', () => {
  it('prefers Opus/WebM, then MP4, else null', () => {
    expect(pickMimeType(() => true)).toBe('audio/webm;codecs=opus');
    expect(pickMimeType((m) => m === 'audio/mp4')).toBe('audio/mp4');
    expect(pickMimeType(() => false)).toBeNull();
  });
});

describe('extensionFor', () => {
  it('maps mp4 to m4a and everything else to webm', () => {
    expect(extensionFor('audio/mp4')).toBe('m4a');
    expect(extensionFor('audio/mp4;codecs=mp4a.40.2')).toBe('m4a');
    expect(extensionFor('audio/webm;codecs=opus')).toBe('webm');
    expect(extensionFor('audio/mpeg')).toBe('mp3');
  });
});

describe('audioFileName', () => {
  const savedAt = new Date(2026, 11, 11, 14, 5).toISOString();
  it('slugs the speaker name and stamps local time', () => {
    expect(audioFileName({ speakerName: ' Jane  O’Doe ', savedAt }, 'audio/webm')).toBe(
      'voice-club_jane-o-doe_2026-12-11_1405.webm',
    );
  });
  it('uses guest for no speaker', () => {
    expect(audioFileName({ speakerName: '', savedAt }, 'audio/mp4')).toBe('voice-club_guest_2026-12-11_1405.m4a');
  });
});

describe('isSpeechResult with audio', () => {
  const base = { id: 'a', speakerName: '', speechType: 'prepared', elapsedMs: 1000, savedAt: '2026-12-11T10:00:00Z' };
  it('accepts results without audio (old data)', () => {
    expect(isSpeechResult(base)).toBe(true);
  });
  it('accepts valid audio meta', () => {
    expect(isSpeechResult({ ...base, audio: { mimeType: 'audio/webm', bytes: 10, durationMs: 1000 } })).toBe(true);
  });
  it('rejects malformed audio meta', () => {
    expect(isSpeechResult({ ...base, audio: { mimeType: 'audio/webm' } })).toBe(false);
  });
});

describe('audioStage', () => {
  it('labels each recorder state', () => {
    expect(audioStage('off', 'pending')).toEqual({ label: 'Audio off', tone: 'muted' });
    expect(audioStage('off', 'granted')).toEqual({ label: 'Audio off', tone: 'muted' });
    expect(audioStage('arming', 'pending')).toEqual({ label: 'Connecting mic…', tone: 'muted' });
    expect(audioStage('armed', 'granted')).toEqual({ label: 'Audio ready', tone: 'ready' });
    expect(audioStage('recording', 'granted')).toEqual({ label: 'Recording', tone: 'live' });
    expect(audioStage('paused', 'granted')).toEqual({ label: 'Rec paused', tone: 'ready' });
  });

  it('reports a blocked or missing microphone', () => {
    expect(audioStage('off', 'denied')).toEqual({ label: 'Mic blocked', tone: 'muted' });
    expect(audioStage('off', 'unsupported')).toEqual({ label: 'No mic', tone: 'muted' });
  });
});
