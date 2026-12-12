import { registerSW } from 'virtual:pwa-register';
import { setUpdateReady } from '../hooks/useUpdate';

/**
 * Registers the service worker (main.tsx only; kept apart so tests never load the virtual module).
 * A new version downloads in the background and waits; the UpdateNotice lets the user reload into it.
 * Installed apps are often resumed rather than relaunched, so also check when the app comes back.
 */
export function registerUpdates(): void {
  if (!('serviceWorker' in navigator)) return;
  const updateSW = registerSW({
    onNeedRefresh() {
      setUpdateReady(() => void updateSW(true));
    },
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) void registration.update().catch(() => undefined);
      });
    },
  });
}
