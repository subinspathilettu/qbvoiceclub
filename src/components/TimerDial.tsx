import type { Signal } from '../domain/timer';
import { BADGE_CLASS, RING_CLASS } from './signalStyles';

const RADIUS = 96;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

type TimerDialProps = {
  progress: number;
  signal: Signal;
  badgeText: string;
  time: string;
  modeLabel: string;
};

export function TimerDial({ progress, signal, badgeText, time, modeLabel }: TimerDialProps) {
  return (
    <div className="relative w-56 h-56 flex items-center justify-center">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 220 220" aria-hidden="true">
        <circle cx="110" cy="110" r={RADIUS} fill="none" stroke="currentColor" strokeWidth="10" className="text-surface-container" />
        <circle
          cx="110"
          cy="110"
          r={RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          className={`${RING_CLASS[signal]} transition-[color,stroke-dashoffset] duration-signal-shift ease-signal-shift`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-gutter-xs">
        <span
          role="status"
          className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full text-label-sm transition-colors duration-signal-shift ${BADGE_CLASS[signal]}`}
        >
          {badgeText}
        </span>
        <div className="font-timer text-timer-hero text-on-surface tabular-nums tracking-tight" aria-label={`Elapsed ${time}`}>
          {time}
        </div>
        <span className="text-body-sm text-on-surface-variant">{modeLabel}</span>
      </div>
    </div>
  );
}
