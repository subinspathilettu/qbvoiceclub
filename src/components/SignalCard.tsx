import type { Signal } from '../domain/timer';
import { BADGE_CLASS, CARD_BG_CLASS, SIGNAL_WORD } from './signalStyles';

type SignalCardProps = { signal: Signal; onClose: () => void };

/**
 * Full-screen color card for the speaker. It hides every other element and follows the
 * live signal, so it changes color as each threshold is reached. Tap anywhere to close.
 * The label sits on a badge-colored pill so the text keeps AA contrast on every color.
 */
export function SignalCard({ signal, onClose }: SignalCardProps) {
  const word = SIGNAL_WORD[signal];
  return (
    <div role="dialog" aria-modal="true" aria-label="Color card" className="fixed inset-0 z-50">
      <button
        type="button"
        onClick={onClose}
        aria-label={`${word}. Tap to close the color card`}
        className={`w-full h-full flex flex-col items-center justify-center px-page-margin pt-[env(safe-area-inset-top)] transition-colors duration-signal-shift ease-signal-shift ${CARD_BG_CLASS[signal]}`}
      >
        <span
          aria-hidden="true"
          className={`rounded-full px-gutter-xl py-gutter-sm text-headline-md uppercase tracking-[0.2em] ${BADGE_CLASS[signal]}`}
        >
          {word}
        </span>
        <span
          aria-hidden="true"
          className="absolute bottom-[max(24px,env(safe-area-inset-bottom))] rounded-full bg-surface-lowest text-on-surface text-label-sm px-gutter-md py-gutter-xs"
        >
          Tap to close
        </span>
      </button>
    </div>
  );
}
