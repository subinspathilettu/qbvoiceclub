import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SpeechTypeId } from '../config/speechTypes';
import { isSpeechResultList, newId, type SpeechResult } from '../domain/results';
import { readJson, STORAGE_KEYS, writeJson } from '../storage/localStore';

export type NewResult = { speakerName: string; speechType: SpeechTypeId; elapsedMs: number };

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
    setResults((list) => [entry, ...list]);
    return entry;
  }, []);

  const renameResult = useCallback((id: string, speakerName: string) => {
    setResults((list) => list.map((r) => (r.id === id ? { ...r, speakerName: speakerName.trim() } : r)));
  }, []);

  const removeResult = useCallback((id: string) => setResults((list) => list.filter((r) => r.id !== id)), []);
  const clearResults = useCallback(() => setResults([]), []);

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
