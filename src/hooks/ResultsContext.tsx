import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SpeechTypeId } from '../config/speechTypes';
import { isSpeechResultList, newId, type SpeechResult } from '../domain/results';
import type { VoiceProfile } from '../domain/voice';
import { clearClips, deleteClip, putClip } from '../storage/audioStore';
import { readJson, STORAGE_KEYS, writeJson } from '../storage/localStore';
import { ensureMp3 } from './mp3';

export type FinishedRecording = { blob: Blob; profile: VoiceProfile; durationMs: number };

export type NewResult = {
  speakerName: string;
  speechType: SpeechTypeId;
  elapsedMs: number;
  recording?: FinishedRecording | null;
};

type ResultsApi = {
  /** Newest first. */
  results: SpeechResult[];
  addResult: (input: NewResult) => SpeechResult;
  renameResult: (id: string, speakerName: string) => void;
  removeResult: (id: string) => void;
  clearResults: () => void;
};

const ResultsContext = createContext<ResultsApi | null>(null);

export function ResultsProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<SpeechResult[]>(() =>
    readJson(STORAGE_KEYS.results, isSpeechResultList, []),
  );

  useEffect(() => writeJson(STORAGE_KEYS.results, results), [results]);

  const addResult = useCallback((input: NewResult) => {
    const entry: SpeechResult = {
      id: newId(),
      speakerName: input.speakerName.trim(),
      speechType: input.speechType,
      elapsedMs: input.elapsedMs,
      savedAt: new Date().toISOString(),
    };
    const rec = input.recording;
    if (rec) {
      entry.audio = {
        mimeType: rec.blob.type,
        bytes: rec.blob.size,
        durationMs: rec.durationMs,
      };
      // If the audio can't be stored, drop the meta so the row doesn't offer a missing clip.
      void putClip(entry.id, { blob: rec.blob, profile: rec.profile }).then((ok) => {
        if (!ok) setResults((list) => list.map((r) => (r.id === entry.id ? { ...r, audio: undefined } : r)));
        // Convert to MP3 in the background so Share is instant later.
        else void ensureMp3(entry.id);
      });
    }
    setResults((list) => [entry, ...list]);
    return entry;
  }, []);

  const renameResult = useCallback((id: string, speakerName: string) => {
    setResults((list) => list.map((r) => (r.id === id ? { ...r, speakerName: speakerName.trim() } : r)));
  }, []);

  const removeResult = useCallback((id: string) => {
    setResults((list) => list.filter((r) => r.id !== id));
    void deleteClip(id);
  }, []);
  const clearResults = useCallback(() => {
    setResults([]);
    void clearClips();
  }, []);

  const api = useMemo(
    () => ({ results, addResult, renameResult, removeResult, clearResults }),
    [results, addResult, renameResult, removeResult, clearResults],
  );

  return <ResultsContext.Provider value={api}>{children}</ResultsContext.Provider>;
}

export function useResults(): ResultsApi {
  const ctx = useContext(ResultsContext);
  if (!ctx) throw new Error('useResults must be used inside ResultsProvider');
  return ctx;
}
