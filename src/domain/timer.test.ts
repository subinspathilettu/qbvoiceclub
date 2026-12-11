import { describe, expect, it } from 'vitest';
import {
  elapsedMs,
  formatMs,
  initialTimerState,
  progressFor,
  signalFor,
  timerReducer,
} from './timer';

const s = (sec: number) => sec * 1000;

describe('signalFor', () => {
  it.each([
    [s(0), 'none'],
    [s(239), 'none'],
    [s(239) + 999, 'none'],
    [s(240), 'green'],
    [s(299), 'green'],
    [s(300), 'orange'],
    [s(359), 'orange'],
    [s(360), 'red'],
    [s(900), 'red'],
  ])('prepared %ims -> %s', (ms, expected) => {
    expect(signalFor(ms, 'prepared')).toBe(expected);
  });

  it.each([
    [s(59), 'none'],
    [s(60), 'green'],
    [s(89), 'green'],
    [s(90), 'orange'],
    [s(119), 'orange'],
    [s(120), 'red'],
  ])('table topic %ims -> %s', (ms, expected) => {
    expect(signalFor(ms, 'tableTopic')).toBe(expected);
  });
});

describe('formatMs', () => {
  it('formats mm:ss and floors partial seconds', () => {
    expect(formatMs(0)).toBe('00:00');
    expect(formatMs(59_999)).toBe('00:59');
    expect(formatMs(s(270))).toBe('04:30');
    expect(formatMs(s(6000))).toBe('100:00');
    expect(formatMs(-5)).toBe('00:00');
  });
});

describe('progressFor', () => {
  it('clamps between 0 and 1 relative to red', () => {
    expect(progressFor(0, 'tableTopic')).toBe(0);
    expect(progressFor(s(60), 'tableTopic')).toBe(0.5);
    expect(progressFor(s(500), 'tableTopic')).toBe(1);
  });
});

describe('timerReducer', () => {
  it('accumulates across stop/resume using timestamps', () => {
    let st = initialTimerState('prepared');
    st = timerReducer(st, { type: 'start', now: 1_000 });
    expect(elapsedMs(st, 11_000)).toBe(10_000);
    st = timerReducer(st, { type: 'stop', now: 11_000 });
    expect(st.status).toBe('stopped');
    expect(elapsedMs(st, 99_000)).toBe(10_000); // frozen while stopped
    st = timerReducer(st, { type: 'start', now: 50_000 });
    expect(elapsedMs(st, 55_000)).toBe(15_000);
  });

  it('reset clears clock and alerts but keeps type and speaker', () => {
    let st = { ...initialTimerState('tableTopic'), speakerName: 'Ana' };
    st = timerReducer(st, { type: 'start', now: 0 });
    st = timerReducer(st, { type: 'markAlerted', signal: 'green' });
    st = timerReducer(st, { type: 'reset' });
    expect(st).toMatchObject({ status: 'idle', accumulatedMs: 0, speechType: 'tableTopic', speakerName: 'Ana', lastAlerted: 'none' });
  });

  it('ignores type switch while running, resets when not', () => {
    let st = timerReducer(initialTimerState('prepared'), { type: 'start', now: 0 });
    expect(timerReducer(st, { type: 'switchType', speechType: 'tableTopic' })).toBe(st);
    st = timerReducer(st, { type: 'stop', now: 5_000 });
    st = timerReducer(st, { type: 'switchType', speechType: 'tableTopic' });
    expect(st).toMatchObject({ status: 'idle', speechType: 'tableTopic', accumulatedMs: 0 });
  });

  it('markAlerted only moves upward', () => {
    let st = timerReducer(initialTimerState(), { type: 'markAlerted', signal: 'orange' });
    st = timerReducer(st, { type: 'markAlerted', signal: 'green' });
    expect(st.lastAlerted).toBe('orange');
  });
});
