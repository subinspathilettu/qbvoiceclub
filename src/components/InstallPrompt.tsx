import { useCallback, useEffect, useState } from 'react';
import { shouldShowInstallPrompt } from '../domain/install';
import { useInstall } from '../hooks/useInstall';
import { useRecorder } from '../hooks/RecorderContext';
import { useTimer } from '../hooks/TimerContext';
import { InstallCard } from './InstallCard';

/**
 * Bottom-sheet invitation to add the app to the home screen, shown on launch in a browser that
 * can install it. "Not now" (a quiet text button), Escape or a tap outside closes it until the next visit.
 * Waits while a speech is timed or recorded, and disappears once the app is installed.
 */
export function InstallPrompt() {
  const { platform } = useInstall();
  const { state } = useTimer();
  const recorder = useRecorder();
  const [dismissed, setDismissed] = useState(false);
  const busy = state.status !== 'idle' || recorder.status === 'recording' || recorder.status === 'paused';
  // Recomputed on every render: desktop Chrome's install prompt can arrive after the first one.
  const visible =
    !dismissed && !busy && shouldShowInstallPrompt({ platform, touch: (navigator.maxTouchPoints ?? 0) > 0 });

  const dismiss = useCallback(() => setDismissed(true), []);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [visible, dismiss]);

  if (!visible) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add Voice Club to your home screen"
      className="fixed inset-0 z-40 flex items-end justify-center bg-on-surface/40"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-xl bg-surface-lowest pt-gutter-lg pb-[max(16px,env(safe-area-inset-bottom))] flex flex-col gap-gutter-sm shadow-lg">
        <p className="px-gutter-lg text-body-md text-on-surface-variant">
          Add Voice Club to your home screen to open it in one tap at every meeting.
        </p>
        <InstallCard />
        <button
          type="button"
          onClick={dismiss}
          className="self-center min-h-[48px] px-gutter-md text-body-sm text-on-surface-variant underline underline-offset-2"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
