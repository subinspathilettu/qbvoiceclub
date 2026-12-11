import { useCallback, useSyncExternalStore } from 'react';
import { installPlatform, type InstallPlatform } from '../domain/install';

/** Chrome/Edge's install prompt event (not in the DOM typings yet). */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
let installed = false;
const subscribers = new Set<() => void>();
const notify = () => subscribers.forEach((fn) => fn());

function isStandalone(): boolean {
  return (
    installed ||
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/**
 * Call once at startup (main.tsx): the browser fires `beforeinstallprompt` early,
 * often before React has mounted the Settings sheet.
 */
export function listenForInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep it for our Install button instead of the mini-infobar
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferred = null;
    notify();
  });
}

function snapshot(): InstallPlatform {
  return installPlatform({
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standalone: isStandalone(),
    hasPrompt: deferred !== null,
  });
}

function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function useInstall(): { platform: InstallPlatform; install: () => void } {
  const platform = useSyncExternalStore(subscribe, snapshot);
  const install = useCallback(() => {
    const e = deferred;
    if (!e) return;
    void e.prompt();
    void e.userChoice.then(({ outcome }) => {
      // The event can only be used once.
      deferred = null;
      if (outcome === 'accepted') installed = true;
      notify();
    });
  }, []);
  return { platform, install };
}
