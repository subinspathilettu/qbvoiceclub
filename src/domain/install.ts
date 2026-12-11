/** How the app can be installed on this device. */
export type InstallPlatform =
  /** Already running as an installed app. */
  | 'installed'
  /** The browser offered a native install prompt (Android/desktop Chrome, Edge). */
  | 'prompt'
  /** iPhone/iPad: install via Share → Add to Home Screen. */
  | 'ios'
  /** Other browsers: use the browser's own menu. */
  | 'manual';

type Env = { userAgent: string; maxTouchPoints: number; standalone: boolean; hasPrompt: boolean };

export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  // iPadOS reports a desktop Mac user agent; touch support gives it away.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function installPlatform({ userAgent, maxTouchPoints, standalone, hasPrompt }: Env): InstallPlatform {
  if (standalone) return 'installed';
  if (hasPrompt) return 'prompt';
  if (isIos(userAgent, maxTouchPoints)) return 'ios';
  return 'manual';
}
