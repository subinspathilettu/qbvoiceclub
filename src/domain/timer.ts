import { SPEECH_TYPES, type SpeechTypeId } from '../config/speechTypes';

export type Signal = 'none' | 'green' | 'orange' | 'red';
export type TimerStatus = 'idle' | 'running' | 'stopped';

const SIGNAL_RANK: Record<Signal, number> = { none: 0, green: 1, orange: 2, red: 3 };

export function signalRank(signal: Signal): number {
  return SIGNAL_RANK[signal];
}

/** Color for an elapsed time. A threshold is reached when elapsed >= threshold. */
export function signalFor(elapsedMs: number, type: SpeechTypeId): Signal {
  const cfg = SPEECH_TYPES[type];
  const sec = Math.floor(elapsedMs / 1000);
  if (sec >= cfg.red) return 'red';
  if (sec >= cfg.orange) return 'orange';
  if (sec >= cfg.green) return 'green';
  return 'none';
}

/** Progress toward red, clamped to 0..1. */
export function progressFor(elapsedMs: number, type: SpeechTypeId): number {
  const redMs = SPEECH_TYPES[type].red * 1000;
  return Math.min(1, Math.max(0, elapsedMs / redMs));
}

/** mm:ss from milliseconds (whole seconds, floored). Minutes grow past 99 if needed. */
export function formatMs(ms: number): string {
  return formatSeconds(Math.floor(Math.max(0, ms) / 1000));
}

export function formatSeconds(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ---------- Timer state machine (pure) ---------- */

export type TimerState = {
  status: TimerStatus;
  speechType: SpeechTypeId;
  /** Time banked from previous running segments. */
  accumulatedMs: number;
  /** Epoch ms when the current running segment began; null unless running. */
  startedAt: number | null;
  speakerName: string;
  /** Highest signal already alerted for this speech, so alerts fire once. */
  lastAlerted: Signal;
};

export type TimerAction =
  | { type: 'start'; now: number }
  | { type: 'stop'; now: number }
  | { type: 'reset' }
  | { type: 'switchType'; speechType: SpeechTypeId }
  | { type: 'setSpeaker'; name: string }
  | { type: 'markAlerted'; signal: Signal };

export function initialTimerState(speechType: SpeechTypeId = 'prepared'): TimerState {
  return { status: 'idle', speechType, accumulatedMs: 0, startedAt: null, speakerName: '', lastAlerted: 'none' };
}

export function elapsedMs(state: TimerState, now: number): number {
  const running = state.status === 'running' && state.startedAt !== null ? Math.max(0, now - state.startedAt) : 0;
  return state.accumulatedMs + running;
}

export function timerReducer(state: TimerState, action: TimerAction): TimerState {
  switch (action.type) {
    case 'start':
      if (state.status === 'running') return state;
      return { ...state, status: 'running', startedAt: action.now };
    case 'stop':
      if (state.status !== 'running') return state;
      return { ...state, status: 'stopped', accumulatedMs: elapsedMs(state, action.now), startedAt: null };
    case 'reset':
      // Keeps speech type and speaker name; clears the clock and alert memory.
      return { ...initialTimerState(state.speechType), speakerName: state.speakerName };
    case 'switchType':
      if (state.status === 'running' || action.speechType === state.speechType) return state;
      return { ...initialTimerState(action.speechType), speakerName: state.speakerName };
    case 'setSpeaker':
      return { ...state, speakerName: action.name };
    case 'markAlerted':
      return signalRank(action.signal) > signalRank(state.lastAlerted) ? { ...state, lastAlerted: action.signal } : state;
  }
}
