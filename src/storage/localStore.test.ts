import { describe, expect, it } from 'vitest';
import { isSpeechResultList } from '../domain/results';
import { readJson, writeJson } from './localStore';

describe('localStore', () => {
  it('returns fallback for missing, corrupt, or invalid data', () => {
    expect(readJson('k', isSpeechResultList, [])).toEqual([]);
    window.localStorage.setItem('k', '{not json');
    expect(readJson('k', isSpeechResultList, [])).toEqual([]);
    window.localStorage.setItem('k', JSON.stringify([{ id: 1 }]));
    expect(readJson('k', isSpeechResultList, [])).toEqual([]);
  });

  it('round-trips valid data', () => {
    const list = [
      { id: 'a', speakerName: '', speechType: 'prepared', elapsedMs: 1000, savedAt: '2026-01-01T00:00:00Z' },
    ];
    writeJson('k', list);
    expect(readJson('k', isSpeechResultList, [])).toEqual(list);
  });
});
