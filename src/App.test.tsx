import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { listenForInstallPrompt } from './hooks/useInstall';
import { setUpdateReady } from './hooks/useUpdate';
import { STORAGE_KEYS } from './storage/localStore';

function tick(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

const btn = (name: RegExp | string) => screen.getByRole('button', { name });

describe('App', () => {
  let vibrate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
    vi.setSystemTime(new Date('2026-12-11T10:00:00Z'));
    vibrate = vi.fn();
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
    window.location.hash = '#/';
  });
  afterEach(() => vi.useRealTimers());

  it('runs Table Topic through green/yellow/red and vibrates once per change', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Table Topic' }));
    fireEvent.click(btn(/start/i));

    tick(59_000);
    expect(screen.getByText('00:59')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Running');

    tick(1_000);
    expect(screen.getByRole('status')).toHaveTextContent('Green');
    tick(30_000);
    expect(screen.getByRole('status')).toHaveTextContent('Yellow');
    tick(30_000);
    expect(screen.getByRole('status')).toHaveTextContent('Red');
    tick(10_000);
    expect(vibrate).toHaveBeenCalledTimes(3);

    // Stop + resume must not re-fire alerts.
    fireEvent.click(btn(/stop/i));
    expect(screen.getByText('02:10')).toBeInTheDocument();
    fireEvent.click(btn(/resume/i));
    tick(2_000);
    expect(vibrate).toHaveBeenCalledTimes(3);
  });

  it('selects a speaker from the member list, saves, and shows it on Recorded Times', () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: /add speaker/i })).not.toBeInTheDocument();
    fireEvent.click(btn('Select speaker (optional)'));
    fireEvent.change(screen.getByLabelText('Search members'), { target: { value: 'karth' } });
    expect(screen.queryByRole('button', { name: 'Ajai Kumar' })).not.toBeInTheDocument();
    fireEvent.click(btn('Karthika Nair'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Speaker: Karthika Nair')).toBeInTheDocument();

    expect(btn(/save to recorded times/i)).toBeDisabled();
    fireEvent.click(btn(/start/i));
    tick(275_000);
    fireEvent.click(btn(/stop/i));
    fireEvent.click(btn(/save to recorded times/i));
    expect(screen.getByText('Saved 04:35 for Karthika Nair.')).toBeInTheDocument();
    expect(screen.getByText('00:00')).toBeInTheDocument();
    expect(screen.getByText('Select speaker (optional)')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: /recorded times/i }));
    expect(screen.getByText('Karthika Nair')).toBeInTheDocument();
    expect(screen.getByText('04:35')).toBeInTheDocument();
    expect(screen.getByText(/Prepared Speech/)).toBeInTheDocument();
  });

  it('saves as Guest Speaker when no member is selected', () => {
    render(<App />);
    fireEvent.click(btn(/start/i));
    tick(3_000);
    fireEvent.click(btn(/stop/i));
    fireEvent.click(btn(/save to recorded times/i));
    expect(screen.getByText('Saved 00:03 for Guest Speaker.')).toBeInTheDocument();
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEYS.results)!);
    expect(stored[0]).toMatchObject({ speakerName: '', elapsedMs: 3_000 });
  });

  it('restores a running timer after a reload', () => {
    const { unmount } = render(<App />);
    fireEvent.click(btn(/start/i));
    tick(5_000);
    unmount();

    vi.setSystemTime(Date.now() + 60_000); // phone locked for a minute
    render(<App />);
    tick(250);
    expect(screen.getByText('01:05')).toBeInTheDocument();
  });

  it('changes speaker, deletes and clears results with two-tap confirmation', () => {
    window.localStorage.setItem(
      STORAGE_KEYS.results,
      JSON.stringify([
        { id: 'b', speakerName: 'Bo', speechType: 'tableTopic', elapsedMs: 95_000, savedAt: '2026-12-11T10:05:00Z' },
        { id: 'a', speakerName: '', speechType: 'prepared', elapsedMs: 300_000, savedAt: '2026-12-11T10:00:00Z' },
      ]),
    );
    window.location.hash = '#/results';
    render(<App />);
    expect(screen.getByText('2 speeches')).toBeInTheDocument();

    fireEvent.click(btn('Change speaker for Guest Speaker'));
    fireEvent.click(btn('Jilson Paul'));
    expect(screen.getByText('Jilson Paul')).toBeInTheDocument();

    fireEvent.click(btn('Delete Bo'));
    expect(screen.getByText('Bo')).toBeInTheDocument();
    fireEvent.click(btn('Tap again to delete'));
    expect(screen.queryByText('Bo')).not.toBeInTheDocument();

    fireEvent.click(btn('Clear all'));
    tick(3_500); // confirmation expires
    expect(btn('Clear all')).toBeInTheDocument();
    fireEvent.click(btn('Clear all'));
    fireEvent.click(btn('Tap again to clear all'));
    expect(screen.getByText('No speeches timed yet.')).toBeInTheDocument();
  });
  it('opens a full-screen color card that follows the current stage', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('tab', { name: 'Table Topic' }));

    // Available before any signal: neutral card.
    fireEvent.click(btn('Show color card'));
    expect(screen.getByRole('dialog', { name: 'Color card' })).toBeInTheDocument();
    fireEvent.click(btn(/no signal\. tap to close/i));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(btn(/start/i));
    tick(60_000);
    fireEvent.click(btn('Show color card'));
    expect(btn(/^green\. tap to close/i)).toBeInTheDocument();

    // The open card changes color as the timer reaches the next stages.
    tick(30_000);
    expect(btn(/^yellow\. tap to close/i)).toBeInTheDocument();
    tick(30_000);
    expect(btn(/^red\. tap to close/i)).toBeInTheDocument();

    fireEvent.click(btn(/^red\. tap to close/i));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(btn(/stop/i)).toBeEnabled();
  });

  it('offers a waiting update only while no speech is in progress', () => {
    const apply = vi.fn();
    render(<App />);
    act(() => setUpdateReady(apply));
    const alert = () => screen.queryByRole('alertdialog', { name: 'New Version Available' });
    expect(alert()).toBeInTheDocument();

    fireEvent.click(btn(/start/i));
    expect(alert()).not.toBeInTheDocument();
    tick(1_000);
    fireEvent.click(btn(/stop/i));
    expect(alert()).not.toBeInTheDocument();
    fireEvent.click(btn(/reset/i));

    fireEvent.click(btn('Reload'));
    expect(apply).toHaveBeenCalledTimes(1);
    act(() => setUpdateReady(null));
  });

  it('offers the native install prompt in Settings and hides it once installed', async () => {
    const prompt = vi.fn().mockResolvedValue(undefined);
    listenForInstallPrompt(); // main.tsx does this at startup
    render(<App />);
    const e = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' as const }),
    });
    act(() => {
      window.dispatchEvent(e);
    });
    expect(e.defaultPrevented).toBe(true);
    // The launch popup offers it too; skip it and use Settings instead.
    expect(screen.getByRole('dialog', { name: /home screen/i })).toBeInTheDocument();
    fireEvent.click(btn('Not now'));
    expect(screen.queryByRole('dialog', { name: /home screen/i })).not.toBeInTheDocument();
    fireEvent.click(btn('Settings'));
    await act(async () => {
      fireEvent.click(btn('Install app'));
    });
    expect(prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('region', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('opens the settings sheet with version, contact and copyright', () => {
    render(<App />);
    fireEvent.click(btn('Settings'));
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveTextContent(`Version${__APP_VERSION__}`);
    expect(screen.getByRole('link', { name: /subinsjose@qburst.com/ })).toHaveAttribute('href', 'mailto:subinsjose@qburst.com');
    expect(dialog).toHaveTextContent('© 2026 Voice Club. All rights reserved.');

    fireEvent.click(btn('Close settings'));
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();
  });

  describe('voice recording', () => {
    type Call = 'start' | 'pause' | 'resume' | 'stop';
    let calls: Call[];
    let getUserMedia: ReturnType<typeof vi.fn>;
    let trackStops: number;

    class FakeRecorder {
      static isTypeSupported = (m: string) => m === 'audio/webm;codecs=opus';
      state: 'inactive' | 'recording' | 'paused' = 'inactive';
      mimeType = 'audio/webm;codecs=opus';
      ondataavailable: ((e: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      start() {
        calls.push('start');
        this.state = 'recording';
      }
      pause() {
        calls.push('pause');
        this.state = 'paused';
      }
      resume() {
        calls.push('resume');
        this.state = 'recording';
      }
      stop() {
        calls.push('stop');
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['audio'], { type: this.mimeType }) });
        this.onstop?.();
      }
    }

    beforeEach(() => {
      calls = [];
      trackStops = 0;
      getUserMedia = vi.fn().mockImplementation(() => Promise.resolve({ getTracks: () => [{ stop: () => (trackStops += 1) }] }));
      Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
      vi.stubGlobal('MediaRecorder', FakeRecorder);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      Reflect.deleteProperty(navigator, 'permissions');
    });

    const recordBtn = () => btn(/^record audio/i);
    const audioLabel = () => screen.getByTestId('audio-stage');

    async function arm() {
      await act(async () => {
        fireEvent.click(recordBtn());
      });
      expect(recordBtn()).toHaveAttribute('aria-pressed', 'true');
    }

    const tap = async (name: RegExp) => {
      await act(async () => {
        fireEvent.click(btn(name));
      });
    };

    it('opens the mic only while the timer runs and joins the parts on Save', async () => {
      await act(async () => {
        render(<App />);
      });
      // Nothing is asked on load; the first tap on the record button asks for the mic.
      expect(getUserMedia).not.toHaveBeenCalled();
      expect(recordBtn()).toHaveAttribute('aria-pressed', 'false');
      expect(recordBtn()).toHaveAccessibleName('Record audio');
      expect(audioLabel()).toHaveTextContent('Audio off');
      await arm();
      // Arming only asks for permission; the mic is closed again straight away.
      expect(getUserMedia).toHaveBeenCalledTimes(1);
      expect(trackStops).toBe(1);
      expect(recordBtn()).toHaveAccessibleName('Record audio, on');
      expect(audioLabel()).toHaveTextContent('Audio ready');

      await tap(/start/i);
      expect(getUserMedia).toHaveBeenCalledTimes(2);
      expect(recordBtn()).toBeDisabled();
      expect(audioLabel()).toHaveTextContent('Recording');
      tick(2_000);
      fireEvent.click(btn(/stop/i));
      expect(trackStops).toBe(2);
      expect(audioLabel()).toHaveTextContent('Rec paused');
      await tap(/resume/i);
      expect(getUserMedia).toHaveBeenCalledTimes(3);
      tick(1_000);
      fireEvent.click(btn(/stop/i));
      expect(trackStops).toBe(3);

      await tap(/save to recorded times/i);
      // One recorder per part: Start…Stop, Resume…Stop.
      expect(calls).toEqual(['start', 'stop', 'start', 'stop']);
      expect(screen.getByText(/saved 00:03 with recording/i)).toBeInTheDocument();
      // Stays armed for the next speaker.
      expect(recordBtn()).toHaveAttribute('aria-pressed', 'true');
    });

    it('lets go of a mic that opens after Stop', async () => {
      render(<App />);
      await arm();
      fireEvent.click(btn(/start/i)); // mic still opening…
      fireEvent.click(btn(/stop/i));
      await act(async () => {});
      expect(calls).toEqual([]);
      expect(trackStops).toBe(2);
    });

    it('discards the recording on Reset', async () => {
      render(<App />);
      await arm();
      await tap(/start/i);
      tick(2_000);
      fireEvent.click(btn(/stop/i));
      fireEvent.click(btn(/reset/i));
      expect(calls).toEqual(['start', 'stop']);
      tick(1_000);
      await act(async () => {
        fireEvent.click(btn(/start/i));
      });
      expect(calls.at(-1)).toBe('start');
    });

    it('shows a crossed mic when the tap is refused', async () => {
      getUserMedia.mockRejectedValue(new Error('denied'));
      render(<App />);
      expect(recordBtn()).toHaveAccessibleName('Record audio');
      await act(async () => {
        fireEvent.click(recordBtn());
      });
      expect(recordBtn()).toHaveAccessibleName('Record audio, microphone not available');
      expect(recordBtn()).toHaveAttribute('aria-pressed', 'false');
      expect(audioLabel()).toHaveTextContent('Mic blocked');
      expect(screen.getByText(/microphone is blocked/i)).toBeInTheDocument();
    });

    it('shows a crossed mic on load when the mic was blocked earlier, without prompting', async () => {
      getUserMedia.mockRejectedValue(new Error('denied'));
      const query = vi.fn().mockResolvedValue({ state: 'denied', addEventListener: vi.fn(), removeEventListener: vi.fn() });
      Object.defineProperty(navigator, 'permissions', { value: { query }, configurable: true });
      await act(async () => {
        render(<App />);
      });
      expect(getUserMedia).not.toHaveBeenCalled();
      expect(recordBtn()).toHaveAccessibleName('Record audio, microphone not available');
      await act(async () => {
        fireEvent.click(recordBtn());
      });
      expect(recordBtn()).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByText(/microphone is blocked/i)).toBeInTheDocument();
    });

    it('explains that the mic needs HTTPS', () => {
      Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
      render(<App />);
      expect(getUserMedia).not.toHaveBeenCalled();
      expect(recordBtn()).toHaveAccessibleName('Record audio, microphone not available');
      expect(audioLabel()).toHaveTextContent('No mic');
      fireEvent.click(recordBtn());
      expect(recordBtn()).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByText(/needs https/i)).toBeInTheDocument();
    });
  });
});
