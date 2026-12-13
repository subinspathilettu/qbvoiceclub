import { useEffect, useRef, useState } from 'react';
import type { SpeechResult } from '../domain/results';
import { audioFileName } from '../domain/recording';
import type { VoiceProfile } from '../domain/voice';
import type { TranscriptState } from '../domain/transcribe';
import { ensureMp3 } from '../hooks/mp3';
import { useRecorder } from '../hooks/RecorderContext';
import { savedTranscript, transcribe, transcriptionSupported } from '../hooks/transcribe';
import { getClip } from '../storage/audioStore';
import { Icon } from './Icon';
import { VoiceGraph } from './VoiceGraph';

type RecordingPanelProps = { result: SpeechResult & { audio: NonNullable<SpeechResult['audio']> } };

type Loaded = { url: string; profile: VoiceProfile; original: File };
/** The file offered for sharing: MP3 once converted, the original recording if conversion fails. */
type Export = { status: 'preparing' } | { status: 'ready'; file: File; url: string; isMp3: boolean };

/** Compact action: icon above a short label, so three fit in a row at 375 px. */
const BTN =
  'flex-1 min-w-0 inline-flex flex-col items-center justify-center gap-0.5 min-h-[56px] rounded px-gutter-xs text-label-sm transition-colors duration-state-change disabled:cursor-not-allowed';
const BTN_ON = 'bg-surface-low text-primary hover:bg-surface-container';
const BTN_OFF = 'bg-surface-container text-on-surface-variant';

function canShareFile(file: File): boolean {
  try {
    return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true;
  } catch {
    return false;
  }
}

/** Playback, voice graph and MP3 share/download for one saved recording. */
export function RecordingPanel({ result }: RecordingPanelProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [missing, setMissing] = useState(false);
  const [exp, setExp] = useState<Export>({ status: 'preparing' });
  const [shareError, setShareError] = useState<string | null>(null);
  const [ratio, setRatio] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptState>({ status: 'idle' });
  const [copied, setCopied] = useState(false);
  const [playUrl, setPlayUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const durationSec = result.audio.durationMs / 1000;
  const { prepareForPlayback } = useRecorder();

  // Opening the panel is a tap: get the device out of recording mode before Play is pressed.
  useEffect(() => {
    prepareForPlayback();
    // Once per opened panel; later recorder changes must not re-run it.
  }, []);

  useEffect(() => {
    const urls: string[] = [];
    let cancelled = false;
    void getClip(result.id).then((clip) => {
      if (cancelled) return;
      if (!clip) return setMissing(true);
      const type = clip.blob.type || result.audio.mimeType;
      const url = URL.createObjectURL(clip.blob);
      urls.push(url);
      const original = new File([clip.blob], audioFileName(result, type), { type });
      setLoaded({ url, profile: clip.profile, original });
      setPlayUrl(url);

      void savedTranscript(result.id).then((text) => {
        if (!cancelled && text !== null) setTranscript({ status: 'done', text });
      });

      void ensureMp3(result.id).then((mp3) => {
        if (cancelled) return;
        const file = mp3 ? new File([mp3], audioFileName(result, 'audio/mpeg'), { type: 'audio/mpeg' }) : original;
        const fileUrl = mp3 ? URL.createObjectURL(file) : url;
        if (mp3) urls.push(fileUrl);
        // Play the MP3 (clean duration, plays first time on iPhone) unless playback already began.
        const el = audioRef.current;
        if (mp3 && (!el || (el.paused && el.currentTime === 0))) setPlayUrl(fileUrl);
        setExp({ status: 'ready', file, url: fileUrl, isMp3: Boolean(mp3) });
      });
    });
    return () => {
      cancelled = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // The clip for an id never changes; reload only for another result.
  }, [result.id]);

  function seek(r: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = r * durationSec;
    setRatio(r);
  }

  function download() {
    if (exp.status !== 'ready') return;
    const a = document.createElement('a');
    a.href = exp.url;
    a.download = exp.file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function share() {
    if (exp.status !== 'ready') return;
    setShareError(null);
    // Called straight from the tap, with nothing awaited first, so the browser keeps the user gesture.
    navigator.share({ files: [exp.file], title: exp.file.name }).catch((e: unknown) => {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setShareError('Sharing didn’t work on this device. Use Download instead.');
    });
  }

  function startTranscription() {
    void transcribe(result.id, setTranscript);
  }

  function copyTranscript() {
    if (transcript.status !== 'done') return;
    void navigator.clipboard?.writeText(transcript.text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  }

  if (missing) {
    return <p className="text-body-sm text-on-surface-variant px-gutter-sm pb-gutter-sm">The recording is no longer on this device.</p>;
  }
  if (!loaded) {
    return <p className="text-body-sm text-on-surface-variant px-gutter-sm pb-gutter-sm">Loading recording…</p>;
  }

  const ready = exp.status === 'ready';
  const kind = ready && !exp.isMp3 ? 'audio' : 'MP3';
  const shareable = ready && canShareFile(exp.file);

  return (
    <div className="flex flex-col gap-gutter-sm px-gutter-sm pb-gutter-sm">
      <VoiceGraph profile={loaded.profile} label="Voice graph: loudness bars with a pitch line" playheadRatio={ratio} onSeek={seek} />
      <audio
        ref={audioRef}
        src={playUrl ?? loaded.url}
        controls
        preload="metadata"
        onTimeUpdate={(e) => setRatio(Math.min(e.currentTarget.currentTime / durationSec, 1))}
        className="w-full h-12"
      />
      <div className="flex gap-gutter-sm">
        {(!ready || shareable) && (
          <button type="button" onClick={share} disabled={!ready} className={`${BTN} ${ready ? 'bg-primary text-on-primary' : BTN_OFF}`}>
            <Icon name="share" />
            {ready ? `Share ${kind}` : 'Preparing…'}
          </button>
        )}
        <button type="button" onClick={download} disabled={!ready} className={`${BTN} ${ready ? BTN_ON : BTN_OFF}`}>
          <Icon name="download" />
          Download {kind}
        </button>
        {transcriptionSupported() && (
          <button
            type="button"
            onClick={startTranscription}
            disabled={transcript.status !== 'idle' && transcript.status !== 'error'}
            className={`${BTN} ${transcript.status === 'idle' || transcript.status === 'error' ? BTN_ON : BTN_OFF}`}
          >
            <Icon name="transcript" />
            {transcript.status === 'done' ? 'Transcribed' : transcript.status === 'error' ? 'Retry' : transcript.status === 'idle' ? 'Transcribe' : 'Working…'}
          </button>
        )}
      </div>
      {ready && !exp.isMp3 && (
        <p className="text-body-sm text-on-surface-variant">MP3 conversion isn’t available on this device, so the original recording is offered.</p>
      )}
      {transcript.status !== 'idle' && (
        <section aria-label="Transcript" className="flex flex-col gap-gutter-xs rounded bg-surface-low p-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h3 className="text-label-lg text-on-surface">Transcript</h3>
            {transcript.status === 'done' && transcript.text && (
              <button
                type="button"
                onClick={copyTranscript}
                className="inline-flex items-center gap-gutter-xs min-h-[40px] rounded-full px-gutter-sm text-label-sm text-primary hover:bg-surface-container"
              >
                <Icon name={copied ? 'check' : 'copy'} className="w-4 h-4" />
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>
          <p aria-live="polite" className="text-body-sm text-on-surface-variant">
            {transcript.status === 'loading' && `Downloading the speech model (one time, about 56 MB)… ${transcript.percent}%`}
            {transcript.status === 'transcribing' && (transcript.partial ? '' : 'Transcribing on this device…')}
            {transcript.status === 'error' && `Couldn’t transcribe: ${transcript.message}`}
            {transcript.status === 'done' && !transcript.text && 'No speech was recognised.'}
          </p>
          {(transcript.status === 'done' || transcript.status === 'transcribing') && (transcript.status === 'done' ? transcript.text : transcript.partial) && (
            <p className="text-body-md text-on-surface whitespace-pre-wrap select-text">
              {transcript.status === 'done' ? transcript.text : `${transcript.partial}…`}
            </p>
          )}
        </section>
      )}
      {shareError && (
        <p role="alert" className="text-body-sm text-error">
          {shareError}
        </p>
      )}
    </div>
  );
}
