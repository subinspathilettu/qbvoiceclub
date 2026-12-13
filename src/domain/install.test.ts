import { describe, expect, it } from 'vitest';
import { installPlatform, isIos, shouldShowInstallPrompt } from './install';

const UA = {
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipadDesktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  iphoneChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneInstagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; en_US)',
  iphoneFacebook: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.38.109]',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
};

const env = (userAgent: string, o: Partial<{ maxTouchPoints: number; standalone: boolean; hasPrompt: boolean }> = {}) => ({
  userAgent,
  maxTouchPoints: 0,
  standalone: false,
  hasPrompt: false,
  ...o,
});

describe('isIos', () => {
  it('detects iPhone and iPadOS (desktop UA with touch), not a Mac', () => {
    expect(isIos(UA.iphone, 5)).toBe(true);
    expect(isIos(UA.ipadDesktop, 5)).toBe(true);
    expect(isIos(UA.ipadDesktop, 0)).toBe(false);
    expect(isIos(UA.androidChrome, 5)).toBe(false);
  });
});

describe('installPlatform', () => {
  it('is installed when running standalone, whatever the browser', () => {
    expect(installPlatform(env(UA.iphone, { standalone: true }))).toBe('installed');
    expect(installPlatform(env(UA.androidChrome, { standalone: true, hasPrompt: true }))).toBe('installed');
  });
  it('uses the native prompt when the browser offered one', () => {
    expect(installPlatform(env(UA.androidChrome, { hasPrompt: true }))).toBe('prompt');
  });
  it('shows Safari steps on iPhone and iPad Safari', () => {
    expect(installPlatform(env(UA.iphone, { maxTouchPoints: 5 }))).toBe('ios-safari');
    expect(installPlatform(env(UA.ipadDesktop, { maxTouchPoints: 5 }))).toBe('ios-safari');
  });
  it('tells other iOS browsers apart from in-app browsers', () => {
    expect(installPlatform(env(UA.iphoneChrome, { maxTouchPoints: 5 }))).toBe('ios-browser');
    expect(installPlatform(env(UA.iphoneInstagram, { maxTouchPoints: 5 }))).toBe('ios-inapp');
    expect(installPlatform(env(UA.iphoneFacebook, { maxTouchPoints: 5 }))).toBe('ios-inapp');
  });
  it('falls back to browser-menu steps elsewhere', () => {
    expect(installPlatform(env(UA.firefox))).toBe('manual');
    expect(installPlatform(env(UA.androidChrome))).toBe('manual');
  });
});

describe('shouldShowInstallPrompt', () => {
  const base = { platform: 'ios-safari' as const, touch: true };

  it('shows in an installable browser', () => {
    expect(shouldShowInstallPrompt(base)).toBe(true);
    expect(shouldShowInstallPrompt({ platform: 'prompt', touch: false })).toBe(true);
    expect(shouldShowInstallPrompt({ ...base, platform: 'ios-inapp' })).toBe(true);
    expect(shouldShowInstallPrompt({ ...base, platform: 'manual' })).toBe(true);
  });

  it('never shows in the installed app or a desktop browser without a prompt', () => {
    expect(shouldShowInstallPrompt({ ...base, platform: 'installed' })).toBe(false);
    expect(shouldShowInstallPrompt({ platform: 'manual', touch: false })).toBe(false);
  });
});
