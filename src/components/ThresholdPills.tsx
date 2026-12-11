import type { SpeechType } from '../config/speechTypes';
import { formatSeconds } from '../domain/timer';

const PILLS = [
  { key: 'green', label: 'Green', bg: 'bg-signal-green-container text-on-signal-green-container', dot: 'bg-signal-green' },
  { key: 'yellow', label: 'Yellow', bg: 'bg-signal-yellow-container text-on-signal-yellow-container', dot: 'bg-signal-yellow' },
  { key: 'red', label: 'Red', bg: 'bg-signal-red-container text-on-signal-red-container', dot: 'bg-signal-red' },
] as const;

export function ThresholdPills({ type }: { type: SpeechType }) {
  return (
    <ul className="w-full grid grid-cols-3 gap-gutter-xs" aria-label="Signal times">
      {PILLS.map((p) => (
        <li
          key={p.key}
          className={`flex items-center justify-center gap-gutter-xs py-gutter-xs px-gutter-sm rounded-full ${p.bg}`}
        >
          <span className={`w-2 h-2 rounded-full ${p.dot}`} aria-hidden="true" />
          <span className="sr-only">{p.label} at</span>
          <span className="font-mono text-mono-sm tabular-nums">{formatSeconds(type[p.key])}</span>
        </li>
      ))}
    </ul>
  );
}
