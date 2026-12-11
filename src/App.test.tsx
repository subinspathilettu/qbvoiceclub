import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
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

  it('opens the settings sheet with version, contact and copyright', () => {
    render(<App />);
    fireEvent.click(btn('Settings'));
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog).toHaveTextContent(`Version${__APP_VERSION__}`);
    expect(screen.getByRole('link', { name: /subinsjose@qburst.com/ })).toHaveAttribute('href', 'mailto:subinsjose@qburst.com');
    expect(dialog).toHaveTextContent('© 2026 Voice Club. All rights reserved.');

    fireEvent.click(btn('Close settings'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
