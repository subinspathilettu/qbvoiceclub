import type { AudioStage, AudioStageTone } from '../domain/recording';

const TONE_CLASS: Record<AudioStageTone, string> = {
  muted: 'text-on-surface-variant',
  ready: 'text-signal-red',
  live: 'text-signal-red',
};

type AudioStatusProps = { stage: AudioStage };

/** Plain-text audio stage (Audio off / Audio ready / Recording …) shown under the timer ring. */
export function AudioStatus({ stage }: AudioStatusProps) {
  return (
    <p
      data-testid="audio-stage"
      aria-live="polite"
      className={`-mt-gutter-sm inline-flex items-center gap-1.5 text-label-sm transition-colors duration-state-change ${TONE_CLASS[stage.tone]}`}
    >
      {stage.tone === 'live' && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-signal-red animate-pulse" />}
      {stage.label}
    </p>
  );
}
