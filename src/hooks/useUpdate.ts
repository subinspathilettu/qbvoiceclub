import { useSyncExternalStore } from 'react';

/** Activates the waiting service worker and reloads into the new version. */
type ApplyUpdate = () => void;

let apply: ApplyUpdate | null = null;
const subscribers = new Set<() => void>();

/** Called by pwa/registerUpdates.ts when a new version has downloaded and is waiting. */
export function setUpdateReady(fn: ApplyUpdate | null): void {
  apply = fn;
  subscribers.forEach((s) => s());
}

function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

/** The pending update's apply function, or null when the app is up to date. */
export function useUpdate(): ApplyUpdate | null {
  return useSyncExternalStore(subscribe, () => apply);
}
