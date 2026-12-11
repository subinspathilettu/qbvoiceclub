import type { MouseEvent } from 'react';
import { VOICE } from '../config/voice';
import { downsample, maxOf, medianOrNull, type VoiceProfile } from '../domain/voice';

type VoiceGraphProps = {
  profile: VoiceProfile;
  /** Accessible description, e.g. the voice summary. */
  label: string;
  /** Number of columns to draw. */
  buckets?: number;
  /** Show only the last N samples, scrolling in from the right (live view). */
  windowSamples?: number;
  /** 0–1 playback position for a playhead. */
  playheadRatio?: number;
  /** Tap-to-seek, with a 0–1 position. */
  onSeek?: (ratio: number) => void;
  className?: string;
};

const H = 40;
const PAD = 2;
const LOG_MIN = Math.log(VOICE.minPitchHz);
const LOG_SPAN = Math.log(VOICE.maxPitchHz) - LOG_MIN;
/** Loudness that fills the full height; quieter speech scales down from it. */
const FULL_SCALE_RMS = 0.2;

function pitchY(hz: number): number {
  const t = (Math.log(hz) - LOG_MIN) / LOG_SPAN;
  return H - PAD - Math.min(Math.max(t, 0), 1) * (H - 2 * PAD);
}

/** Loudness as bars, pitch as a line on a log scale (so equal musical steps look equal). */
export function VoiceGraph({ profile, label, buckets = 120, windowSamples, playheadRatio, onSeek, className = '' }: VoiceGraphProps) {
  let loud = profile.loudness;
  let pitch = profile.pitchHz;
  let offset = 0;
  if (windowSamples !== undefined) {
    loud = loud.slice(-windowSamples);
    pitch = pitch.slice(-windowSamples);
    offset = windowSamples - loud.length;
  }
  const total = windowSamples ?? loud.length;
  const cols = Math.max(1, Math.min(buckets, total));
  const scale = cols / Math.max(total, 1);
  const loudCols = downsample(loud, Math.max(1, Math.round(loud.length * scale)), maxOf);
  const pitchCols = downsample(pitch, loudCols.length, medianOrNull);
  const start = Math.round(offset * scale);

  let d = '';
  let pen = false;
  pitchCols.forEach((hz, i) => {
    if (hz === null) {
      pen = false;
      return;
    }
    const x = start + i;
    const y = pitchY(hz).toFixed(1);
    // A new run starts as a short dash so even a single voiced column is visible.
    d += pen ? `L${x + 0.5},${y}` : `M${x + 0.1},${y}L${x + 0.5},${y}`;
    pen = true;
  });

  function handleClick(e: MouseEvent<SVGSVGElement>) {
    if (!onSeek) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onSeek(Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1));
  }

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${cols} ${H}`}
      preserveAspectRatio="none"
      onClick={handleClick}
      className={`w-full h-14 rounded bg-surface-low ${onSeek ? 'cursor-pointer' : ''} ${className}`}
    >
      {loudCols.map((v, i) => {
        const h = Math.max(Math.sqrt(Math.min(v / FULL_SCALE_RMS, 1)) * (H - 2 * PAD), v >= VOICE.silenceRms ? 1 : 0);
        return <rect key={i} x={start + i + 0.15} width={0.7} y={(H - h) / 2} height={h} className="fill-primary/55" />;
      })}
      {d && <path d={d} fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" className="stroke-primary" />}
      {playheadRatio !== undefined && (
        <line
          x1={playheadRatio * cols}
          x2={playheadRatio * cols}
          y1={0}
          y2={H}
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          className="stroke-secondary"
        />
      )}
    </svg>
  );
}
