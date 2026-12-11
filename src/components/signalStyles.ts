import type { Signal } from '../domain/timer';

export const RING_CLASS: Record<Signal, string> = {
  none: 'text-primary',
  green: 'text-signal-green',
  orange: 'text-signal-orange',
  red: 'text-signal-red',
};

export const BADGE_CLASS: Record<Signal, string> = {
  none: 'bg-surface-container text-on-surface-variant',
  green: 'bg-signal-green-container text-on-signal-green-container',
  orange: 'bg-signal-orange-container text-on-signal-orange-container',
  red: 'bg-signal-red-container text-on-signal-red-container',
};

export const SIGNAL_LABEL: Record<Exclude<Signal, 'none'>, string> = {
  green: 'Green · Target',
  orange: 'Orange · Warning',
  red: 'Red · Time Up',
};

/** Full-screen signal card background. */
export const CARD_BG_CLASS: Record<Signal, string> = {
  none: 'bg-surface-container',
  green: 'bg-signal-green',
  orange: 'bg-signal-orange',
  red: 'bg-signal-red',
};

export const SIGNAL_WORD: Record<Signal, string> = {
  none: 'No signal',
  green: 'Green',
  orange: 'Orange',
  red: 'Red',
};
