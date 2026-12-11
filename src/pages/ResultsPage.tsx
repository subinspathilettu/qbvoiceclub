import { useEffect, useState } from 'react';
import { DEFAULT_SPEAKER_NAME, SPEECH_TYPES } from '../config/speechTypes';
import { formatMs } from '../domain/timer';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { RecordingPanel } from '../components/RecordingPanel';
import { SpeakerPicker } from '../components/SpeakerPicker';
import { VARIATION_LABEL } from '../domain/voice';
import { useResults } from '../hooks/ResultsContext';

const CONFIRM_WINDOW_MS = 3000;

/** Two-tap confirmation: first tap arms, second tap within the window confirms. */
function useArmed(): [string | null, (key: string, action: () => void) => void] {
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(null), CONFIRM_WINDOW_MS);
    return () => window.clearTimeout(id);
  }, [armed]);
  const trigger = (key: string, action: () => void) => {
    if (armed === key) {
      setArmed(null);
      action();
    } else {
      setArmed(key);
    }
  };
  return [armed, trigger];
}

function formatClock(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ResultsPage() {
  const { results, renameResult, removeResult, clearResults } = useResults();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [armed, trigger] = useArmed();

  const count = results.length;
  const editing = editingId ? results.find((r) => r.id === editingId) : undefined;

  return (
    <>
      <AppHeader title="Recorded Times" subtitle={count === 1 ? '1 speech' : `${count} speeches`} />

      <main className="flex-1 flex flex-col gap-gutter-md px-page-margin pt-gutter-xs">
        {count === 0 ? (
          <div className="flex flex-col items-center gap-gutter-sm rounded-xl bg-surface-lowest shadow-sm p-gutter-xl text-center">
            <span className="text-on-surface-variant">
              <Icon name="list" className="w-8 h-8" />
            </span>
            <p className="text-title-md text-on-surface">No speeches timed yet.</p>
            <p className="text-body-sm text-on-surface-variant">Saved times from the Timer tab appear here.</p>
          </div>
        ) : (
          <>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => trigger('__all__', clearResults)}
                className={`rounded-full px-gutter-md py-gutter-xs min-h-[36px] text-label-lg transition-colors duration-state-change ${
                  armed === '__all__' ? 'bg-signal-red text-on-signal-red' : 'text-error hover:bg-signal-red-container'
                }`}
              >
                {armed === '__all__' ? 'Tap again to clear all' : 'Clear all'}
              </button>
            </div>

            <ul className="flex flex-col gap-gutter-sm">
              {results.map((r, i) => (
                <li key={r.id} className="flex flex-col rounded-xl bg-surface-lowest shadow-sm">
                  <div className="flex items-center gap-gutter-sm pl-gutter-md pr-gutter-xs py-gutter-sm">
                    <span className="font-mono text-mono-sm text-on-surface-variant w-6 shrink-0" aria-hidden="true">
                      {count - i}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className={`text-title-md truncate ${r.speakerName ? 'text-on-surface' : 'text-on-surface-variant'}`}>
                        {r.speakerName || DEFAULT_SPEAKER_NAME}
                      </p>
                      <p className="text-body-sm text-on-surface-variant truncate">
                        {SPEECH_TYPES[r.speechType].label} · {formatClock(r.savedAt)}
                      </p>
                  </div>
                  <span className="font-mono text-mono-md tabular-nums text-on-surface">{formatMs(r.elapsedMs)}</span>
                  <button
                    type="button"
                    aria-label={`Change speaker for ${r.speakerName || DEFAULT_SPEAKER_NAME}`}
                    onClick={() => setEditingId(r.id)}
                    className="inline-flex items-center justify-center w-10 h-10 rounded-full text-on-surface-variant hover:bg-surface-low"
                  >
                    <Icon name="person" className="w-[18px] h-[18px]" />
                  </button>
                  <button
                    type="button"
                    aria-label={
                      armed === r.id ? 'Tap again to delete' : `Delete ${r.speakerName || DEFAULT_SPEAKER_NAME}`
                    }
                    onClick={() => trigger(r.id, () => removeResult(r.id))}
                    className={`inline-flex items-center justify-center h-10 rounded-full transition-colors duration-state-change ${
                      armed === r.id
                        ? 'bg-signal-red text-on-signal-red px-gutter-sm text-label-sm'
                        : 'w-10 text-on-surface-variant hover:bg-signal-red-container hover:text-error'
                    }`}
                  >
                    {armed === r.id ? 'Delete?' : <Icon name="delete" className="w-[18px] h-[18px]" />}
                  </button>
                  </div>
                  {r.audio && (
                    <>
                      <button
                        type="button"
                        aria-expanded={playingId === r.id}
                        onClick={() => setPlayingId(playingId === r.id ? null : r.id)}
                        className="mx-gutter-sm mb-gutter-sm flex items-center gap-gutter-sm rounded min-h-[48px] px-gutter-sm bg-surface-low text-left text-body-sm text-on-surface hover:bg-surface-container"
                      >
                        <span className="text-primary">
                          <Icon name={playingId === r.id ? 'expandLess' : 'play'} />
                        </span>
                        <span className="flex-1 min-w-0 truncate">
                          {playingId === r.id ? 'Hide recording' : 'Play recording'} · {formatMs(r.audio.durationMs)}
                        </span>
                        {r.audio.summary.variation && (
                          <span className="shrink-0 rounded-full bg-primary-container text-on-primary-container px-gutter-sm py-0.5 text-label-sm">
                            {VARIATION_LABEL[r.audio.summary.variation]}
                          </span>
                        )}
                      </button>
                      {playingId === r.id && <RecordingPanel result={{ ...r, audio: r.audio }} />}
                    </>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      {editing && (
        <SpeakerPicker
          selected={editing.speakerName}
          onSelect={(name) => renameResult(editing.id, name)}
          onClose={() => setEditingId(null)}
        />
      )}
    </>
  );
}
