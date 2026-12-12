import { useRecorder } from '../hooks/RecorderContext';
import { useTimer } from '../hooks/TimerContext';
import { useUpdate } from '../hooks/useUpdate';

/**
 * "New version available · Reload" bar. Waits while a speech is timed or recorded, since reloading
 * would interrupt it (an in-progress recording can't survive a reload); shows again once idle.
 */
export function UpdateNotice() {
  const apply = useUpdate();
  const { state } = useTimer();
  const recorder = useRecorder();
  const busy = state.status !== 'idle' || recorder.status === 'recording' || recorder.status === 'paused';
  if (!apply || busy) return null;
  return (
    <div
      aria-live="polite"
      className="flex items-center justify-between gap-gutter-sm bg-primary text-on-primary px-page-margin pt-[max(4px,env(safe-area-inset-top))] pb-gutter-xs"
    >
      <p className="text-label-lg">New version available</p>
      <button
        type="button"
        onClick={apply}
        className="shrink-0 inline-flex items-center justify-center min-h-[48px] px-gutter-md rounded-full bg-on-primary text-primary text-label-lg active:scale-95 transition-transform duration-state-change"
      >
        Reload
      </button>
    </div>
  );
}
