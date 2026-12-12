import { useState } from 'react';
import { DEFAULT_SPEAKER_NAME, SPEECH_TYPES, type SpeechTypeId } from '../config/speechTypes';
import { audioStage } from '../domain/recording';
import { formatMs, progressFor } from '../domain/timer';
import { AppHeader } from '../components/AppHeader';
import { AudioStatus } from '../components/AudioStatus';
import { Icon } from '../components/Icon';
import { ModeTabs } from '../components/ModeTabs';
import { RecordButton } from '../components/RecordButton';
import { SpeakerPicker } from '../components/SpeakerPicker';
import { SignalCard } from '../components/SignalCard';
import { CARD_FILL_CLASS, SIGNAL_LABEL } from '../components/signalStyles';
import { ThresholdPills } from '../components/ThresholdPills';
import { TimerDial } from '../components/TimerDial';
import { VoiceGraph } from '../components/VoiceGraph';
import { VOICE } from '../config/voice';
import { useRecorder } from '../hooks/RecorderContext';
import { useResults, type FinishedRecording } from '../hooks/ResultsContext';
import { useTimer } from '../hooks/TimerContext';

const BTN = 'inline-flex items-center justify-center gap-gutter-xs rounded-full px-gutter-md py-gutter-sm font-label text-label-lg transition-[color,background-color,transform] duration-state-change ease-state-change';
const BTN_DISABLED = 'bg-surface-container text-on-surface-variant cursor-not-allowed';
const BTN_ACTIVE = 'shadow-sm hover:opacity-95 active:scale-[0.98]';

export function TimerPage() {
  const { state, elapsedMs, signal, start, stop, reset, switchType, setSpeaker } = useTimer();
  const { addResult } = useResults();
  const recorder = useRecorder();
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [cardOpen, setCardOpen] = useState(false);

  const type = SPEECH_TYPES[state.speechType];
  const isRunning = state.status === 'running';
  const canSave = !isRunning && !saving && elapsedMs >= 1000;
  const recorderOn = recorder.status !== 'off' && recorder.status !== 'arming';
  const time = formatMs(elapsedMs);

  const badgeText =
    signal !== 'none' ? SIGNAL_LABEL[signal] : isRunning ? 'Running' : state.status === 'stopped' ? 'Paused' : 'Ready';

  function handleStart() {
    setFeedback('');
    start();
  }

  function handleReset() {
    setFeedback('');
    reset();
  }

  function handleSwitch(id: SpeechTypeId) {
    setFeedback('');
    switchType(id);
  }

  function commitSave(recording: FinishedRecording | null) {
    const name = state.speakerName.trim();
    addResult({ speakerName: name, speechType: state.speechType, elapsedMs, recording });
    setFeedback(`Saved ${time}${recording ? ' with recording' : ''} for ${name || DEFAULT_SPEAKER_NAME}.`);
    setSpeaker('');
    reset();
  }

  function handleSave() {
    if (!canSave) return;
    if (recorder.status !== 'recording' && recorder.status !== 'paused') return commitSave(null);
    // Wait for the recorder to flush its last chunk before saving.
    setSaving(true);
    void recorder.finish(elapsedMs).then((recording) => {
      commitSave(recording);
      setSaving(false);
    });
  }

  return (
    <>
      <AppHeader title="Voice Club" subtitle="Find your voice. Own the stage." />

      <main className="flex-1 flex flex-col gap-gutter-md px-page-margin pt-gutter-xs">
        <ModeTabs value={state.speechType} onChange={handleSwitch} disabled={isRunning} />

        <article className="w-full rounded-xl bg-surface-lowest shadow-sm p-gutter-lg flex flex-col items-center gap-gutter-md">
          <div className="relative w-full flex justify-center">
            <TimerDial
              progress={progressFor(elapsedMs, state.speechType)}
              signal={signal}
              badgeText={badgeText}
              time={time}
              modeLabel={type.label}
            />
            <RecordButton
              status={recorder.status}
              mic={recorder.mic}
              disabled={isRunning}
              onClick={recorder.toggle}
              className="absolute -left-gutter-md top-1/2 -translate-y-1/2"
            />
            <button
              type="button"
              onClick={() => setCardOpen(true)}
              aria-haspopup="dialog"
              aria-label="Show color card"
              className="absolute -right-gutter-md top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-12 h-14 rounded text-on-surface transition-transform duration-state-change ease-state-change active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Icon
                name="holdCard"
                className="w-12 h-12"
                accentClassName={`${CARD_FILL_CLASS[signal]} transition-[fill] duration-signal-shift`}
              />
            </button>
          </div>
          <AudioStatus stage={audioStage(recorder.status, recorder.mic)} />
          {recorderOn && (
            <VoiceGraph
              profile={recorder.liveProfile}
              label="Live voice graph: loudness bars with a pitch line"
              buckets={100}
              windowSamples={(VOICE.liveWindowSec * 1000) / VOICE.sampleIntervalMs}
            />
          )}
          <ThresholdPills type={type} />
        </article>

        {recorder.message && (
          <p aria-live="polite" className="-mt-gutter-xs text-body-sm text-center text-on-surface-variant">
            {recorder.message}
          </p>
        )}

        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          aria-haspopup="dialog"
          className="w-full flex items-center justify-between gap-gutter-sm rounded-full bg-surface-lowest shadow-sm px-gutter-md py-gutter-sm min-h-[48px] text-left transition-colors duration-state-change ease-state-change hover:bg-surface-low"
        >
          <span className="flex items-center gap-gutter-sm min-w-0">
            <span className="text-primary">
              <Icon name="person" />
            </span>
            <span className={`text-body-md truncate ${state.speakerName ? 'text-on-surface' : 'text-on-surface-variant'}`}>
              {state.speakerName ? `Speaker: ${state.speakerName}` : 'Select speaker (optional)'}
            </span>
          </span>
          <span className="text-on-surface-variant">
            <Icon name="chevronRight" />
          </span>
        </button>

        <section aria-label="Timer controls" className="flex flex-col gap-gutter-sm">
          <div className="grid grid-cols-3 gap-gutter-sm">
            <button
              type="button"
              onClick={handleStart}
              disabled={isRunning || recorder.status === 'arming'}
              className={`${BTN} min-h-[52px] ${isRunning || recorder.status === 'arming' ? BTN_DISABLED : `bg-primary text-on-primary ${BTN_ACTIVE}`}`}
            >
              <Icon name="play" />
              {state.status === 'stopped' ? 'Resume' : 'Start'}
            </button>
            <button
              type="button"
              onClick={stop}
              disabled={!isRunning}
              className={`${BTN} min-h-[52px] ${isRunning ? `bg-signal-red text-on-signal-red ${BTN_ACTIVE}` : BTN_DISABLED}`}
            >
              <Icon name="stop" />
              Stop
            </button>
            <button
              type="button"
              onClick={handleReset}
              className={`${BTN} min-h-[52px] bg-surface-lowest text-on-surface shadow-sm hover:bg-surface-low active:scale-[0.98]`}
            >
              <Icon name="restart" />
              Reset
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className={`${BTN} mt-gutter-sm min-h-[48px] ${canSave ? `bg-secondary text-on-secondary ${BTN_ACTIVE}` : BTN_DISABLED}`}
          >
            <Icon name="bookmark" />
            Save to Recorded Times
          </button>

          <p
            aria-live="polite"
            className={`text-body-sm text-center rounded-full px-gutter-md py-gutter-xs ${
              feedback ? 'text-on-signal-green-container bg-signal-green-container' : 'sr-only'
            }`}
          >
            {feedback}
          </p>
        </section>
      </main>

      {cardOpen && <SignalCard signal={signal} onClose={() => setCardOpen(false)} />}

      {pickerOpen && (
        <SpeakerPicker selected={state.speakerName} onSelect={setSpeaker} onClose={() => setPickerOpen(false)} />
      )}
    </>
  );
}
