import { useId, useState } from 'react';
import { useRecorder } from '../hooks/RecorderContext';
import { useTimer } from '../hooks/TimerContext';
import { useUpdate } from '../hooks/useUpdate';

/**
 * iOS-style alert: "New Version Available" with Later / Reload. Waits while a speech is timed or
 * recorded, since reloading would interrupt it; shows once idle. Later hides it until next launch.
 */
export function UpdateNotice() {
  const apply = useUpdate();
  const { state } = useTimer();
  const recorder = useRecorder();
  const [later, setLater] = useState(false);
  const titleId = useId();
  const bodyId = useId();
  const busy = state.status !== 'idle' || recorder.status === 'recording' || recorder.status === 'paused';
  if (!apply || busy || later) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 px-gutter-lg">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="w-[270px] overflow-hidden rounded-[14px] bg-surface-lowest/95 backdrop-blur-xl shadow-lg text-center"
      >
        <div className="px-gutter-md pt-gutter-md pb-gutter-md">
          <h2 id={titleId} className="text-title-md text-on-surface">
            New Version Available
          </h2>
          <p id={bodyId} className="mt-1 text-body-sm text-on-surface">
            Reload to get the latest version of Voice Club.
          </p>
        </div>
        <div className="grid grid-cols-2 border-t border-on-surface/15">
          <button
            type="button"
            onClick={() => setLater(true)}
            className="min-h-[48px] text-title-md font-normal text-primary active:bg-on-surface/10"
          >
            Later
          </button>
          <button
            type="button"
            onClick={apply}
            className="min-h-[48px] border-l border-on-surface/15 text-title-md text-primary active:bg-on-surface/10"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  );
}
