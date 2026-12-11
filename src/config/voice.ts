/** Voice recording and modulation analysis settings. The only place these numbers live. */
export const VOICE = {
  /** How often the analyser is sampled while the timer runs. */
  sampleIntervalMs: 100,
  /** Analyser FFT size (time-domain window); 2048 at 48 kHz ≈ 43 ms, enough for 75 Hz. */
  fftSize: 2048,
  /** Speaking-voice pitch band. */
  minPitchHz: 75,
  maxPitchHz: 400,
  /** RMS below this counts as silence (no pitch, counts toward pauses). */
  silenceRms: 0.01,
  /** Autocorrelation clarity (0–1) needed to trust a pitch reading. */
  minClarity: 0.85,
  /** Silence at least this long counts as a pause. */
  pauseMs: 1500,
  /** Pitch-range labels (semitones between 10th and 90th percentile of voiced frames). */
  monotoneBelowSemitones: 4,
  variedFromSemitones: 8,
  /** Seconds shown in the live graph. */
  liveWindowSec: 20,
  /** MediaRecorder audio bitrate (~1.5 MB per 6 min). */
  audioBitsPerSecond: 32_000,
} as const;
