import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecorderProvider } from '../hooks/RecorderContext';
import { ResultsProvider } from '../hooks/ResultsContext';
import { TimerProvider } from '../hooks/TimerContext';
import { InstallPrompt } from './InstallPrompt';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

const renderPrompt = () =>
  render(
    <ResultsProvider>
      <TimerProvider>
        <RecorderProvider>
          <InstallPrompt />
        </RecorderProvider>
      </TimerProvider>
    </ResultsProvider>,
  );

const dialog = () => screen.queryByRole('dialog', { name: /home screen/i });

describe('InstallPrompt', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('invites iPhone Safari visitors and closes on Not now', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: IPHONE, maxTouchPoints: 5 });
    renderPrompt();
    expect(dialog()).toHaveTextContent('Add to Home Screen');
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(dialog()).not.toBeInTheDocument();
  });

  it('comes back on the next visit after Not now', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: IPHONE, maxTouchPoints: 5 });
    const { unmount } = renderPrompt();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    unmount();
    renderPrompt();
    expect(dialog()).toBeInTheDocument();
  });

  it('is not shown in the installed app or on a desktop browser', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: IPHONE, maxTouchPoints: 5, standalone: true });
    renderPrompt();
    expect(dialog()).not.toBeInTheDocument();
    vi.stubGlobal('navigator', { ...navigator, standalone: false, maxTouchPoints: 0, userAgent: 'Mozilla/5.0 (Windows NT 10.0; rv:133.0) Gecko/20100101 Firefox/133.0' });
    renderPrompt();
    expect(dialog()).not.toBeInTheDocument();
  });
});
