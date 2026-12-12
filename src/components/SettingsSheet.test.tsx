import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SettingsSheet } from './SettingsSheet';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

describe('SettingsSheet install section', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows Add to Home Screen steps on iPhone Safari', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: IPHONE, maxTouchPoints: 5 });
    render(<SettingsSheet onClose={() => {}} />);
    const section = screen.getByRole('region', { name: 'Install app' });
    expect(section).toHaveTextContent('Tap Share');
    expect(section).toHaveTextContent('Add to Home Screen');
    expect(section).toHaveTextContent('Open this page in Safari');
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('sends iPhone in-app browsers to Safari', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: `${IPHONE} Instagram 357.0.0.25.101`, maxTouchPoints: 5 });
    render(<SettingsSheet onClose={() => {}} />);
    const section = screen.getByRole('region', { name: 'Install app' });
    expect(section).toHaveTextContent('Open in Safari');
    expect(section).toHaveTextContent('can’t add apps');
  });

  it('is hidden when already running as an installed app', () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: IPHONE, maxTouchPoints: 5, standalone: true });
    render(<SettingsSheet onClose={() => {}} />);
    expect(screen.queryByRole('region', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('points other browsers to their menu', () => {
    render(<SettingsSheet onClose={() => {}} />);
    expect(screen.getByRole('region', { name: 'Install app' })).toHaveTextContent('Open your browser menu');
  });
});
