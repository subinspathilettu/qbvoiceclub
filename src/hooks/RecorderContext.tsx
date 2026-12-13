import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { VOICE } from '../config/voice';
import { pickMimeType, type MicPermission, type RecorderStatus } from '../domain/recording';
import { detectPitch, emptyProfile, rms, type VoiceProfile } from '../domain/voice';
import { readJson, STORAGE_KEYS, writeJson } from '../storage/localStore';
import { getAudioContext, setAudioSession, suspendAudio } from './alerts';
import type { FinishedRecording } from './ResultsContext';
import { useTimer } from './TimerContext';

export type { MicPermission, RecorderStatus };

type RecorderApi = {
  status: RecorderStatus;
  mic: MicPermission;
  /** Why recording is unavailable or stopped; null when all is well. */
  message: string | null;
  /** Grows while recording; empty otherwise. */
  liveProfile: VoiceProfile;
  /** Arm (asks for the mic) or disarm (releases it). Call from a tap. */
  toggle: () => void;
  /**
   * Before playing a saved recording: release an armed but idle mic and switch to playback.
   * On iPhone an open mic keeps the audio session in record mode, and the first play is silent.
   * Does nothing while a speech is being recorded.
   */
  prepareForPlayback: () => void;
  /** Stop and hand back the recording (null if none). Leaves the recorder armed for the next speech. */
  finish: (durationMs: number) => Promise<FinishedRecording | null>;
};

const RecorderContext = createContext<RecorderApi | null>(null);

const isTrue = (v: unknown): v is boolean => v === true;
const RELOAD_MESSAGE = 'Recording stopped: the page was reloaded.';
const DENIED_MESSAGE = 'Microphone is blocked. Allow it in your browser’s site settings.';

function unsupportedReason(): string | null {
  if (typeof window === 'undefined') return 'Recording isn’t supported here.';
  if (!window.isSecureContext) return 'Microphone needs HTTPS (or localhost).';
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    return 'Recording isn’t supported in this browser.';
  }
  return null;
}

export function RecorderProvider({ children }: { children: ReactNode }) {
  const { state } = useTimer();
  const status = state.status;

  const [recStatus, setRecStatus] = useState<RecorderStatus>('off');
  const [mic, setMic] = useState<MicPermission>(() => (unsupportedReason() ? 'unsupported' : 'pending'));
  const [message, setMessage] = useState<string | null>(null);
  const [liveProfile, setLiveProfile] = useState<VoiceProfile>(() => emptyProfile());

  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const profileRef = useRef<VoiceProfile>(emptyProfile());
  const sampleTimerRef = useRef<number | null>(null);

  // A recording can't survive a reload; if one was in progress, say so.
  useEffect(() => {
    if (readJson(STORAGE_KEYS.recording, isTrue, false)) {
      writeJson(STORAGE_KEYS.recording, false);
      if (status !== 'idle') setMessage(RELOAD_MESSAGE);
    }
    // Mount only: `status` here is the state restored from storage.
  }, []);

  // The microphone is only asked for when the record button is tapped. Here we just read the
  // current permission (no prompt) so an earlier "block" shows as a crossed mic straight away,
  // and follow later changes made in the browser's site settings, where supported.
  useEffect(() => {
    if (unsupportedReason()) return;
    let cancelled = false;
    let perm: PermissionStatus | null = null;
    const onChange = () => {
      if (perm?.state === 'granted') setMic('granted');
      else if (perm?.state === 'denied') setMic('denied');
      else if (perm?.state === 'prompt') setMic('pending');
    };
    navigator.permissions
      ?.query({ name: 'microphone' as PermissionName })
      .then((p) => {
        if (cancelled) return;
        perm = p;
        onChange();
        p.addEventListener('change', onChange);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      perm?.removeEventListener('change', onChange);
    };
  }, []);

  const stopSampling = useCallback(() => {
    if (sampleTimerRef.current !== null) window.clearInterval(sampleTimerRef.current);
    sampleTimerRef.current = null;
  }, []);

  const startSampling = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser || sampleTimerRef.current !== null) return;
    const buf = new Float32Array(analyser.fftSize);
    const rate = analyser.context.sampleRate;
    sampleTimerRef.current = window.setInterval(() => {
      analyser.getFloatTimeDomainData(buf);
      const p = profileRef.current;
      p.loudness.push(rms(buf));
      p.pitchHz.push(detectPitch(buf, rate));
      setLiveProfile({ ...p });
    }, VOICE.sampleIntervalMs);
  }, []);

  /** Drop any in-progress recording (Reset, mode switch, disarm). */
  const discard = useCallback(() => {
    stopSampling();
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec) {
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state !== 'inactive') rec.stop();
    }
    chunksRef.current = [];
    profileRef.current = emptyProfile();
    setLiveProfile(emptyProfile());
    writeJson(STORAGE_KEYS.recording, false);
  }, [stopSampling]);

  const releaseMic = useCallback(() => {
    discard();
    sourceRef.current?.disconnect();
    sourceRef.current = null;
    analyserRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, [discard]);

  useEffect(() => releaseMic, [releaseMic]);

  const toggle = useCallback(() => {
    if (recStatus !== 'off') {
      releaseMic();
      setRecStatus('off');
      setMessage(null);
      return;
    }
    const reason = unsupportedReason();
    if (reason) {
      setMessage(reason);
      return;
    }
    // Unlock audio inside the tap (mobile autoplay rules) before the async permission prompt.
    setAudioSession('auto');
    const ctx = getAudioContext();
    setRecStatus('arming');
    setMessage(null);
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((stream) => {
        streamRef.current = stream;
        if (ctx) {
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = VOICE.fftSize;
          source.connect(analyser);
          sourceRef.current = source;
          analyserRef.current = analyser;
        }
        setMic('granted');
        setRecStatus('armed');
      })
      .catch(() => {
        setMic('denied');
        setRecStatus('off');
        setMessage(DENIED_MESSAGE);
      });
  }, [recStatus, releaseMic]);

  // Follow the timer: Start → record, Stop → pause, Resume → resume, Reset → discard.
  useEffect(() => {
    const stream = streamRef.current;
    if (status === 'idle') {
      discard();
      setMessage((m) => (m === RELOAD_MESSAGE ? null : m));
      if (recStatus === 'recording' || recStatus === 'paused') setRecStatus('armed');
      return;
    }
    if (!stream || recStatus === 'off' || recStatus === 'arming') return;

    if (status === 'running') {
      let rec = recorderRef.current;
      if (!rec) {
        const mimeType = pickMimeType((m) => MediaRecorder.isTypeSupported(m));
        try {
          rec = new MediaRecorder(stream, {
            ...(mimeType ? { mimeType } : {}),
            audioBitsPerSecond: VOICE.audioBitsPerSecond,
          });
        } catch {
          setMessage('Couldn’t start recording.');
          return;
        }
        chunksRef.current = [];
        profileRef.current = emptyProfile();
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorderRef.current = rec;
        rec.start(1000);
        writeJson(STORAGE_KEYS.recording, true);
      } else if (rec.state === 'paused') {
        rec.resume();
      }
      startSampling();
      setRecStatus('recording');
    } else if (status === 'stopped') {
      const rec = recorderRef.current;
      if (rec?.state === 'recording') rec.pause();
      stopSampling();
      if (rec) setRecStatus('paused');
    }
  }, [status, recStatus, discard, startSampling, stopSampling]);

  const prepareForPlayback = useCallback(() => {
    if (recStatus === 'recording' || recStatus === 'paused') return;
    if (recStatus !== 'off') {
      releaseMic();
      setRecStatus('off');
    }
    suspendAudio();
    setAudioSession('playback');
  }, [recStatus, releaseMic]);

  const finish = useCallback(
    (durationMs: number) => {
      const rec = recorderRef.current;
      if (!rec) return Promise.resolve(null);
      stopSampling();
      const profile = profileRef.current;
      recorderRef.current = null;
      return new Promise<FinishedRecording | null>((resolve) => {
        const done = () => {
          const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
          chunksRef.current = [];
          profileRef.current = emptyProfile();
          setLiveProfile(emptyProfile());
          writeJson(STORAGE_KEYS.recording, false);
          setRecStatus(streamRef.current ? 'armed' : 'off');
          resolve(blob.size > 0 ? { blob, profile, durationMs } : null);
        };
        if (rec.state === 'inactive') return done();
        rec.onstop = done;
        rec.stop();
      });
    },
    [stopSampling],
  );

  const api = useMemo(
    () => ({ status: recStatus, mic, message, liveProfile, toggle, prepareForPlayback, finish }),
    [recStatus, mic, message, liveProfile, toggle, prepareForPlayback, finish],
  );

  return <RecorderContext.Provider value={api}>{children}</RecorderContext.Provider>;
}

export function useRecorder(): RecorderApi {
  const ctx = useContext(RecorderContext);
  if (!ctx) throw new Error('useRecorder must be used inside RecorderProvider');
  return ctx;
}
