import { useEffect, useId, type ReactNode } from 'react';
import { ABOUT } from '../config/about';
import { Icon } from './Icon';
import { InstallCard } from './InstallCard';

type SettingsSheetProps = { onClose: () => void };

export function SettingsSheet({ onClose }: SettingsSheetProps) {
  const titleId = useId();
  const year = new Date().getFullYear();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-30 flex items-end justify-center bg-on-surface/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-xl bg-surface-lowest pt-gutter-lg pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col gap-gutter-md shadow-lg">
        <div className="flex items-center justify-between px-gutter-lg">
          <h2 id={titleId} className="text-headline-md text-on-surface">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex items-center justify-center w-12 h-12 rounded-full text-on-surface-variant hover:bg-surface-low"
          >
            <Icon name="close" />
          </button>
        </div>

        <InstallCard />

        <dl className="mx-gutter-lg rounded bg-surface-low divide-y divide-on-surface/10">
          <Row label="Version">
            <span className="font-timer">{ABOUT.version}</span>
          </Row>
          <Row label="Contact us">
            <span className="flex flex-col items-end text-right">
              <span>{ABOUT.contactName}</span>
              <a
                href={`mailto:${ABOUT.contactEmail}`}
                className="inline-flex items-center gap-1 min-h-[48px] text-primary underline underline-offset-2"
              >
                <Icon name="mail" className="w-4 h-4" />
                {ABOUT.contactEmail}
              </a>
            </span>
          </Row>
        </dl>

        <p className="px-gutter-lg text-center text-body-sm text-on-surface-variant">
          © {year} {ABOUT.copyrightHolder}. All rights reserved.
        </p>
      </div>
    </div>
  );
}

type RowProps = { label: string; children: ReactNode };

function Row({ label, children }: RowProps) {
  return (
    <div className="flex items-center justify-between gap-gutter-md px-gutter-md min-h-[48px] py-gutter-sm">
      <dt className="text-label-lg text-on-surface-variant">{label}</dt>
      <dd className="text-body-md text-on-surface min-w-0 break-all">{children}</dd>
    </div>
  );
}
