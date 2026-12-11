import { useEffect, useRef, useState } from 'react';
import type { SpeechResult } from '../domain/results';
import { audioFileName } from '../domain/recording';
import type { VoiceProfile } from '../domain/voice';
import { ensureMp3 } from '../hooks/mp3';
import { getClip } from '../storage/audioStore';
import { Icon } from './Icon';
import { VoiceGraph } from './VoiceGraph';

type RecordingPanelProps = { result: SpeechResult & { audio: NonNullable<SpeechResult['audio']> } };

type Loaded = { url: string; profile: VoiceProfile; original: File };
/** The file offered for sharing: MP3 once converted, the original recording if conversion fails. */
type Export = { status: 'preparing' } | { status: 'ready'; file: File; url: string; isMp3: boolean };

const BTN =
  'flex-1 inline-flex items-center justify-center gap-gutter-xs min-h-[48px] rounded-full px-gutter-md text-label-lg transition-colors duration-state-change disabled:cursor-not-allowed';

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
  const audioRef = useRef<HTMLAudioElement>(null);
  const durationSec = result.audio.durationMs / 1000;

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

      void ensureMp3(result.id).then((mp3) => {
        if (cancelled) return;
        const file = mp3 ? new File([mp3], audioFileName(result, 'audio/mpeg'), { type: 'audio/mpeg' }) : original;
        const fileUrl = mp3 ? URL.createObjectURL(file) : url;
        if (mp3) urls.push(fileUrl);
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
        src={loaded.url}
        controls
        preload="metadata"
        onTimeUpdate={(e) => setRatio(Math.min(e.currentTarget.currentTime / durationSec, 1))}
        className="w-full h-12"
      />
      <div className="flex gap-gutter-sm">
        {(!ready || shareable) && (
          <button
            type="button"
            onClick={share}
            disabled={!ready}
            className={`${BTN} ${ready ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'}`}
          >
            <Icon name="share" className="w-[18px] h-[18px]" />
            {ready ? `Share ${kind}` : 'Preparing MP3…'}
          </button>
        )}
        <button
          type="button"
          onClick={download}
          disabled={!ready}
          className={`${BTN} ${ready ? 'bg-surface-low text-primary' : 'bg-surface-container text-on-surface-variant'}`}
        >
          <Icon name="download" className="w-[18px] h-[18px]" />
          Download {kind}
        </button>
      </div>
      {ready && !exp.isMp3 && (
        <p className="text-body-sm text-on-surface-variant">MP3 conversion isn’t available on this device, so the original recording is offered.</p>
      )}
      {shareError && (
        <p role="alert" className="text-body-sm text-error">
          {shareError}
        </p>
      )}
    </div>
  );
}
