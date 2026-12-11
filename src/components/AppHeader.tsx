import { useCallback, useState } from 'react';
import { Icon } from './Icon';
import { SettingsSheet } from './SettingsSheet';

type AppHeaderProps = { title: string; subtitle: string };

export function AppHeader({ title, subtitle }: AppHeaderProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  return (
    <header className="flex items-start justify-between gap-gutter-sm px-page-margin pt-gutter-lg pb-gutter-sm">
      <div className="flex flex-col min-w-0">
        <h1 className="text-headline-md text-on-surface">{title}</h1>
        <p className="text-body-sm text-on-surface-variant">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={() => setSettingsOpen(true)}
        aria-label="Settings"
        aria-haspopup="dialog"
        className="-mr-gutter-sm inline-flex items-center justify-center w-12 h-12 rounded-full text-on-surface-variant hover:bg-surface-low"
      >
        <Icon name="settings" className="w-6 h-6" />
      </button>
      {settingsOpen && <SettingsSheet onClose={closeSettings} />}
    </header>
  );
}
