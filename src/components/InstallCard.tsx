import { useState, type ReactNode } from 'react';
import type { InstallPlatform } from '../domain/install';
import { useInstall } from '../hooks/useInstall';
import { Icon, type IconName } from './Icon';

const APP_ICON = `${import.meta.env.BASE_URL}pwa-192.png`;

/**
 * "Install app" card for the Settings sheet: a one-tap Install button where the browser offers a
 * native prompt, otherwise numbered steps for this browser. Hidden once running as an installed app.
 */
export function InstallCard() {
  const { platform, install } = useInstall();
  if (platform === 'installed') return null;
  return (
    <section aria-label="Install app" className="mx-gutter-lg rounded-md border border-outline-variant bg-surface-lowest overflow-hidden">
      <div className="flex items-center gap-gutter-md bg-primary-container text-on-primary-container px-gutter-md py-gutter-md">
        <img src={APP_ICON} alt="" width={48} height={48} className="w-12 h-12 shrink-0 rounded shadow-sm" />
        <div className="min-w-0">
          <p className="text-title-md">Install Voice Club</p>
          <p className="text-body-sm">Opens full screen from your home screen and works offline.</p>
        </div>
      </div>
      <div className="px-gutter-md py-gutter-md flex flex-col gap-gutter-md">
        {platform === 'prompt' ? (
          <button
            type="button"
            onClick={install}
            className="inline-flex items-center justify-center gap-gutter-xs w-full min-h-[48px] rounded-full bg-primary text-on-primary text-label-lg active:scale-[0.98] transition-transform duration-state-change"
          >
            <Icon name="download" />
            Install app
          </button>
        ) : (
          <Steps platform={platform} />
        )}
      </div>
    </section>
  );
}

function Steps({ platform }: { platform: Exclude<InstallPlatform, 'installed' | 'prompt'> }) {
  if (platform === 'ios-inapp') {
    return (
      <>
        <p className="text-body-md text-on-surface">This in-app browser can’t add apps to your home screen. Open the page in Safari first.</p>
        <ol className="flex flex-col gap-gutter-sm">
          <Step n={1}>
            Tap <Key icon="moreHoriz">More</Key> or the compass, then <strong>Open in Safari</strong>.
          </Step>
          <Step n={2}>Or copy the link and paste it into Safari.</Step>
        </ol>
        <CopyLink />
      </>
    );
  }
  if (platform === 'manual') {
    return (
      <ol className="flex flex-col gap-gutter-sm">
        <Step n={1}>
          Open your browser menu <Key icon="moreVert">Menu</Key>
        </Step>
        <Step n={2}>
          Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.
        </Step>
      </ol>
    );
  }
  return (
    <>
      <ol className="flex flex-col gap-gutter-sm">
        <Step n={1}>
          Tap <Key icon="iosShare">Share</Key>{' '}
          <span className="text-on-surface-variant">
            {platform === 'ios-safari'
              ? '(in the toolbar; on iOS 26 it’s under ••• )'
              : '(in the address bar, or under ••• )'}
          </span>
        </Step>
        <Step n={2}>
          Scroll down and tap <Key icon="addBox">Add to Home Screen</Key>{' '}
          <span className="text-on-surface-variant">(under “View More” if it’s hidden)</span>
        </Step>
        <Step n={3}>
          Tap <strong>Add</strong>.
        </Step>
      </ol>
      <div className="flex items-center gap-gutter-sm rounded-sm bg-surface-low px-gutter-sm py-gutter-xs">
        <p className="flex-1 text-body-sm text-on-surface-variant">No “Add to Home Screen”? Open this page in Safari.</p>
        <CopyLink compact />
      </div>
    </>
  );
}

function Step({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-gutter-sm text-body-md text-on-surface">
      <span aria-hidden="true" className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-on-primary text-label-sm">
        {n}
      </span>
      <span className="pt-0.5 leading-6">{children}</span>
    </li>
  );
}

/** Looks like the browser control the user has to tap. */
function Key({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 align-middle px-1.5 py-0.5 rounded border border-outline-variant bg-surface-low text-label-sm text-on-surface whitespace-nowrap">
      <Icon name={icon} className="w-4 h-4 text-primary" />
      {children}
    </span>
  );
}

const pageUrl = () => window.location.href.split('#')[0];

function CopyLink({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const canCopy = typeof navigator !== 'undefined' && !!navigator.clipboard?.writeText;
  const copy = () => {
    void navigator.clipboard
      .writeText(pageUrl())
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };
  return (
    <div className={compact ? 'shrink-0' : 'flex flex-col gap-gutter-xs'}>
      {!compact && (
        <p className="font-timer text-mono-sm text-on-surface-variant break-all select-all rounded-sm bg-surface-low px-gutter-sm py-gutter-xs">
          {pageUrl()}
        </p>
      )}
      {canCopy && (
        <button
          type="button"
          onClick={copy}
          className={`inline-flex items-center justify-center gap-1 min-h-[48px] rounded-full border border-primary text-primary text-label-lg ${compact ? 'px-gutter-sm' : 'w-full'}`}
        >
          <Icon name={copied ? 'check' : 'copy'} className="w-4 h-4" />
          {copied ? 'Link copied' : 'Copy link'}
        </button>
      )}
    </div>
  );
}
