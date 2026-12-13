import type { Signal } from '../domain/timer';

/** Vibration + Web Audio beeps. Every call degrades silently when unsupported. */

let audioCtx: AudioContext | null = null;

/** Must be called from a user gesture (e.g. the Start tap) because of mobile autoplay rules. */
export function unlockAudio(): void {
  try {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    audioCtx ??= new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
  } catch {
    audioCtx = null;
  }
}

type AudioSessionType = 'auto' | 'playback' | 'play-and-record';

/** iOS 17+ Safari: tell the system what kind of audio the page is doing (no-op elsewhere). */
export function setAudioSession(type: AudioSessionType): void {
  const session = (navigator as Navigator & { audioSession?: { type: AudioSessionType } }).audioSession;
  if (!session) return;
  try {
    session.type = type;
  } catch {
    /* unsupported */
  }
}

/** Pause the shared AudioContext (Start resumes it via unlockAudio). */
export function suspendAudio(): void {
  if (audioCtx?.state === 'running') void audioCtx.suspend().catch(() => undefined);
}

/** The shared AudioContext once unlocked by a user gesture, or null. */
export function getAudioContext(): AudioContext | null {
  unlockAudio();
  return audioCtx;
}

/** Number of pulses per signal: green 1, yellow 2, red 3. */
const PULSES: Record<Exclude<Signal, 'none'>, number> = { green: 1, yellow: 2, red: 3 };
const PITCH: Record<Exclude<Signal, 'none'>, number> = { green: 660, yellow: 760, red: 880 };

export function vibrate(signal: Exclude<Signal, 'none'>): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  const pattern: number[] = [];
  for (let i = 0; i < PULSES[signal]; i++) pattern.push(200, 120);
  pattern.pop();
  try {
    navigator.vibrate(pattern);
  } catch {
    /* unsupported */
  }
}

export function beep(signal: Exclude<Signal, 'none'>): void {
  const ctx = audioCtx;
  if (!ctx) return;
  try {
    const start = ctx.currentTime + 0.01;
    for (let i = 0; i < PULSES[signal]; i++) {
      const t = start + i * 0.28;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = PITCH[signal];
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    }
  } catch {
    /* ignore */
  }
}
