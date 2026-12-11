import type { Signal } from '../domain/timer';

export const RING_CLASS: Record<Signal, string> = {
  none: 'text-primary',
  green: 'text-signal-green',
  yellow: 'text-signal-yellow',
  red: 'text-signal-red',
};

export const BADGE_CLASS: Record<Signal, string> = {
  none: 'bg-surface-container text-on-surface-variant',
  green: 'bg-signal-green-container text-on-signal-green-container',
  yellow: 'bg-signal-yellow-container text-on-signal-yellow-container',
  red: 'bg-signal-red-container text-on-signal-red-container',
};

export const SIGNAL_LABEL: Record<Exclude<Signal, 'none'>, string> = {
  green: 'Green · Target',
  yellow: 'Yellow · Warning',
  red: 'Red · Time Up',
};

/** Fill for the held card in the color-card button icon. */
export const CARD_FILL_CLASS: Record<Signal, string> = {
  none: 'fill-on-surface',
  green: 'fill-signal-green',
  yellow: 'fill-signal-yellow',
  red: 'fill-signal-red',
};

/** Full-screen signal card background. */
export const CARD_BG_CLASS: Record<Signal, string> = {
  none: 'bg-surface-container',
  green: 'bg-signal-green',
  yellow: 'bg-signal-yellow',
  red: 'bg-signal-red',
};

export const SIGNAL_WORD: Record<Signal, string> = {
  none: 'No signal',
  green: 'Green',
  yellow: 'Yellow',
  red: 'Red',
};
