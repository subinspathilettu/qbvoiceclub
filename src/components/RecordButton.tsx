import type { MicPermission, RecorderStatus } from '../hooks/RecorderContext';
import { Icon } from './Icon';

type RecordButtonProps = {
  status: RecorderStatus;
  mic: MicPermission;
  /** Locked while the timer runs so audio and time stay aligned. */
  disabled: boolean;
  onClick: () => void;
  className?: string;
};

const NAME: Record<RecorderStatus, string> = {
  off: 'Record audio',
  arming: 'Record audio, connecting microphone',
  armed: 'Record audio, on',
  recording: 'Record audio, recording',
  paused: 'Record audio, paused',
};

/**
 * Icon-only mic toggle for the left-center slot of the timer dial (mirrors the color card button).
 * Grey struck-through mic = off, red mic = on (pulsing dot while recording), faded struck mic = no
 * microphone access.
 * The REC tag beside the status badge gives the text cue while recording.
 */
export function RecordButton({ status, mic, disabled, onClick, className = '' }: RecordButtonProps) {
  const blocked = mic === 'denied' || mic === 'unsupported';
  const on = status !== 'off';
  const icon = blocked || !on ? 'micOff' : 'mic';
  const color = blocked ? 'text-on-surface-variant/50' : on ? 'text-signal-red' : 'text-on-surface-variant';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      aria-label={blocked ? 'Record audio, microphone not available' : NAME[status]}
      className={`inline-flex items-center justify-center w-12 h-14 rounded transition-[color,transform] duration-state-change ease-state-change active:scale-95 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${color} ${className}`}
    >
      <span className={`relative ${status === 'arming' ? 'animate-pulse' : ''}`}>
        <Icon name={icon} className="w-8 h-8" />
        {status === 'recording' && (
          <span aria-hidden="true" className="absolute top-0 -right-0.5 w-2.5 h-2.5 rounded-full bg-signal-red ring-2 ring-surface-lowest animate-pulse" />
        )}
      </span>
    </button>
  );
}
