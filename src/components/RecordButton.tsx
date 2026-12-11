import type { RecorderStatus } from '../hooks/RecorderContext';
import { Icon } from './Icon';

type RecordButtonProps = {
  status: RecorderStatus;
  /** Locked while the timer runs so audio and time stay aligned. */
  disabled: boolean;
  onClick: () => void;
  className?: string;
};

const LABEL: Record<RecorderStatus, string> = {
  off: 'Record',
  arming: 'Wait…',
  armed: 'Armed',
  recording: 'Live',
  paused: 'Paused',
};

const STYLE: Record<RecorderStatus, string> = {
  off: 'text-on-surface-variant',
  arming: 'text-on-surface-variant',
  armed: 'bg-signal-red-container text-on-signal-red-container',
  recording: 'bg-signal-red-container text-on-signal-red-container',
  paused: 'bg-signal-red-container text-on-signal-red-container',
};

/** Mic toggle for the left-center slot of the timer dial (mirrors the color card button). */
export function RecordButton({ status, disabled, onClick, className = '' }: RecordButtonProps) {
  const on = status !== 'off';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label="Record audio"
      className={`inline-flex flex-col items-center justify-center gap-0.5 w-12 h-14 rounded transition-[color,background-color,transform] duration-state-change ease-state-change active:scale-95 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${STYLE[status]} ${className}`}
    >
      <span className="relative">
        <Icon name={on ? 'mic' : 'micOutline'} className="w-6 h-6" />
        {status === 'recording' && (
          <span aria-hidden="true" className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-signal-red animate-pulse" />
        )}
      </span>
      <span aria-hidden="true" className="text-label-sm leading-none">
        {LABEL[status]}
      </span>
    </button>
  );
}
