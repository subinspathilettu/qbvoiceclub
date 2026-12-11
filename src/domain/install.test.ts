import { describe, expect, it } from 'vitest';
import { installPlatform, isIos } from './install';

const UA = {
  androidChrome: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  ipadDesktop: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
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
  it('shows iOS steps on iPhone and iPad', () => {
    expect(installPlatform(env(UA.iphone, { maxTouchPoints: 5 }))).toBe('ios');
    expect(installPlatform(env(UA.ipadDesktop, { maxTouchPoints: 5 }))).toBe('ios');
  });
  it('falls back to browser-menu steps elsewhere', () => {
    expect(installPlatform(env(UA.firefox))).toBe('manual');
    expect(installPlatform(env(UA.androidChrome))).toBe('manual');
  });
});
