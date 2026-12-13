/** How the app can be installed on this device. */
export type InstallPlatform =
  /** Already running as an installed app. */
  | 'installed'
  /** The browser offered a native install prompt (Android/desktop Chrome, Edge). */
  | 'prompt'
  /** iPhone/iPad Safari: Share → Add to Home Screen. */
  | 'ios-safari'
  /** iPhone/iPad Chrome, Firefox, Edge…: their own Share → Add to Home Screen (iOS 16.4+). */
  | 'ios-browser'
  /** iPhone/iPad in-app browser (Instagram, Facebook, LinkedIn…): can't install, open in Safari first. */
  | 'ios-inapp'
  /** Other browsers: use the browser's own menu. */
  | 'manual';

type Env = { userAgent: string; maxTouchPoints: number; standalone: boolean; hasPrompt: boolean };

const IOS_IN_APP = /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Line\/|MicroMessenger|Twitter|Snapchat|GSA\//;
const IOS_OTHER_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser/;

export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  // iPadOS reports a desktop Mac user agent; touch support gives it away.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function installPlatform({ userAgent, maxTouchPoints, standalone, hasPrompt }: Env): InstallPlatform {
  if (standalone) return 'installed';
  if (hasPrompt) return 'prompt';
  if (isIos(userAgent, maxTouchPoints)) {
    if (IOS_IN_APP.test(userAgent)) return 'ios-inapp';
    if (IOS_OTHER_BROWSER.test(userAgent)) return 'ios-browser';
    return 'ios-safari';
  }
  return 'manual';
}

type PromptEnv = { platform: InstallPlatform; touch: boolean };

/**
 * Whether to pop up the "Add to home screen" invitation on launch: only in a browser that can
 * install (native prompt, any iPhone/iPad browser, or a touch device's browser menu), never in an
 * installed app or on a desktop browser without a prompt.
 */
export function shouldShowInstallPrompt({ platform, touch }: PromptEnv): boolean {
  if (platform === 'installed') return false;
  return platform !== 'manual' || touch;
}
