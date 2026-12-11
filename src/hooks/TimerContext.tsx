import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import { isSpeechTypeId, type SpeechTypeId } from '../config/speechTypes';
import {
  elapsedMs as computeElapsed,
  initialTimerState,
  signalFor,
  signalRank,
  timerReducer,
  type Signal,
  type TimerState,
} from '../domain/timer';
import { isRecord, readJson, STORAGE_KEYS, writeJson } from '../storage/localStore';
import { beep, unlockAudio, vibrate } from './alerts';

const SIGNALS: Signal[] = ['none', 'green', 'yellow', 'red'];
const TICK_MS = 250;

function isTimerState(value: unknown): value is TimerState {
  if (!isRecord(value)) return false;
  const { status, startedAt } = value;
  return (
    (status === 'idle' || status === 'running' || status === 'stopped') &&
    isSpeechTypeId(value.speechType) &&
    typeof value.accumulatedMs === 'number' &&
    value.accumulatedMs >= 0 &&
    (startedAt === null || typeof startedAt === 'number') &&
    (status !== 'running' || typeof startedAt === 'number') &&
    typeof value.speakerName === 'string' &&
    SIGNALS.includes(value.lastAlerted as Signal)
  );
}

type TimerApi = {
  state: TimerState;
  elapsedMs: number;
  signal: Signal;
  start: () => void;
  stop: () => void;
  reset: () => void;
  switchType: (type: SpeechTypeId) => void;
  setSpeaker: (name: string) => void;
};

const TimerContext = createContext<TimerApi | null>(null);

export function TimerProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(timerReducer, undefined, () =>
    readJson(STORAGE_KEYS.timer, isTimerState, initialTimerState()),
  );
  const [now, setNow] = useState(() => Date.now());

  // Persist every change so a refresh mid-speech resumes correctly.
  useEffect(() => writeJson(STORAGE_KEYS.timer, state), [state]);

  // Re-render while running. Elapsed is always derived from timestamps, never tick counts.
  useEffect(() => {
    if (state.status !== 'running') return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), TICK_MS);
    const onVisible = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [state.status]);

  const elapsed = computeElapsed(state, now);
  const signal = signalFor(elapsed, state.speechType);

  // Fire vibration + beep once per threshold per speech.
  useEffect(() => {
    if (state.status !== 'running' || signal === 'none') return;
    if (signalRank(signal) <= signalRank(state.lastAlerted)) return;
    vibrate(signal);
    beep(signal);
    dispatch({ type: 'markAlerted', signal });
  }, [signal, state.status, state.lastAlerted]);

  const start = useCallback(() => {
    unlockAudio();
    const t = Date.now();
    setNow(t);
    dispatch({ type: 'start', now: t });
  }, []);
  const stop = useCallback(() => {
    const t = Date.now();
    setNow(t);
    dispatch({ type: 'stop', now: t });
  }, []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);
  const switchType = useCallback((speechType: SpeechTypeId) => dispatch({ type: 'switchType', speechType }), []);
  const setSpeaker = useCallback((name: string) => dispatch({ type: 'setSpeaker', name }), []);

  const api = useMemo(
    () => ({ state, elapsedMs: elapsed, signal, start, stop, reset, switchType, setSpeaker }),
    [state, elapsed, signal, start, stop, reset, switchType, setSpeaker],
  );

  return <TimerContext.Provider value={api}>{children}</TimerContext.Provider>;
}

export function useTimer(): TimerApi {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimer must be used inside TimerProvider');
  return ctx;
}
