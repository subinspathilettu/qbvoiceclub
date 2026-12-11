import { useEffect, useRef, useState } from 'react';
import type { SpeechResult } from '../domain/results';
import { audioFileName } from '../domain/recording';
import { describeSummary, type VoiceProfile } from '../domain/voice';
import { getClip } from '../storage/audioStore';
import { Icon } from './Icon';
import { VoiceGraph } from './VoiceGraph';

type RecordingPanelProps = { result: SpeechResult & { audio: NonNullable<SpeechResult['audio']> } };

type Loaded = { url: string; file: File; profile: VoiceProfile };

/** Playback, voice graph and share/download for one saved recording. */
export function RecordingPanel({ result }: RecordingPanelProps) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [missing, setMissing] = useState(false);
  const [ratio, setRatio] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const durationSec = result.audio.durationMs / 1000;
  const summary = describeSummary(result.audio.summary);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    void getClip(result.id).then((clip) => {
      if (cancelled) return;
      if (!clip) return setMissing(true);
      url = URL.createObjectURL(clip.blob);
      const file = new File([clip.blob], audioFileName(result, clip.blob.type || result.audio.mimeType), {
        type: clip.blob.type || result.audio.mimeType,
      });
      setLoaded({ url, file, profile: clip.profile });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
    // The clip for an id never changes; reload only for another result.
  }, [result.id]);

  function seek(r: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = r * durationSec;
    setRatio(r);
  }

  async function share() {
    if (!loaded) return;
    const { file, url } = loaded;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: file.name });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
  }

  if (missing) {
    return <p className="text-body-sm text-on-surface-variant px-gutter-sm pb-gutter-sm">The recording is no longer on this device.</p>;
  }

  return (
    <div className="flex flex-col gap-gutter-sm px-gutter-sm pb-gutter-sm">
      {loaded ? (
        <>
          <VoiceGraph profile={loaded.profile} label={`Voice graph. ${summary}`} playheadRatio={ratio} onSeek={seek} />
          <p className="text-body-sm text-on-surface-variant">{summary}</p>
          <div className="flex items-center gap-gutter-sm">
            <audio
              ref={audioRef}
              src={loaded.url}
              controls
              preload="metadata"
              onTimeUpdate={(e) => setRatio(Math.min(e.currentTarget.currentTime / durationSec, 1))}
              className="flex-1 min-w-0 h-12"
            />
            <button
              type="button"
              onClick={() => void share()}
              aria-label="Share recording"
              className="inline-flex items-center justify-center w-12 h-12 rounded-full text-primary hover:bg-surface-low"
            >
              <Icon name="share" />
            </button>
          </div>
        </>
      ) : (
        <p className="text-body-sm text-on-surface-variant">Loading recording…</p>
      )}
    </div>
  );
}
