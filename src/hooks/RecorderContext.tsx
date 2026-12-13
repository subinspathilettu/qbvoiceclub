import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { VOICE } from '../config/voice';
import { pickMimeType, type MicPermission, type RecorderStatus } from '../domain/recording';
import { detectPitch, emptyProfile, rms, type VoiceProfile } from '../domain/voice';
import { readJson, STORAGE_KEYS, writeJson } from '../storage/localStore';
import { getAudioContext, setAudioSession, suspendAudio } from './alerts';
import { joinParts } from './mp3';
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
  /** Arm (asks for mic permission) or disarm. The mic itself only opens while the timer runs. Call from a tap. */
  toggle: () => void;
  /**
   * Before playing a saved recording: switch the iPhone audio session to playback (and pause the
   * beep context), so the first play isn't silent. Does nothing while a speech is being recorded.
   */
  prepareForPlayback: () => void;
  /** Hand back the speech's recording, parts joined (null if none). Leaves the recorder armed for the next speech. */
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
  /** Finished parts of this speech (one per Start/Resume … Stop) and their pending flushes. */
  const partsRef = useRef<Blob[]>([]);
  const pendingRef = useRef<Promise<void>[]>([]);
  /** Bumped to cancel a mic that is still opening. */
  const openingRef = useRef(0);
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

  /** Close the microphone (and the analyser fed by it) so the device leaves recording mode. */
  const closeMic = useCallback(() => {
    stopSampling();
    sourceRef.current?.disconnect();
    sourceRef.current = null;
    analyserRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, [stopSampling]);

  /** End the current part; its audio is added to `partsRef` once the recorder flushes. */
  const endPart = useCallback(() => {
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (!rec) return;
    // The last chunk arrives after stop(); it lands in this part's own array.
    const chunks = chunksRef.current;
    const flushed = new Promise<void>((resolve) => {
      const done = () => {
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        if (blob.size > 0) partsRef.current.push(blob);
        resolve();
      };
      if (rec.state === 'inactive') return done();
      rec.onstop = done;
      rec.stop();
    });
    pendingRef.current.push(flushed);
  }, []);

  /** Drop the speech's recording (Reset, mode switch, disarm) and close the mic. */
  const discard = useCallback(() => {
    openingRef.current += 1; // a mic still opening is closed when it arrives
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (rec) {
      rec.ondataavailable = null;
      rec.onstop = null;
      if (rec.state !== 'inactive') rec.stop();
    }
    closeMic();
    chunksRef.current = [];
    partsRef.current = [];
    pendingRef.current = [];
    profileRef.current = emptyProfile();
    setLiveProfile(emptyProfile());
    writeJson(STORAGE_KEYS.recording, false);
  }, [closeMic]);

  useEffect(() => discard, [discard]);

  /** Open the mic and record a new part (Start / Resume). */
  const startPart = useCallback(() => {
    const attempt = ++openingRef.current;
    setAudioSession('auto');
    const ctx = getAudioContext();
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((stream) => {
        // Stopped or reset while the mic was opening: let it go again.
        if (attempt !== openingRef.current) return stream.getTracks().forEach((t) => t.stop());
        const mimeType = pickMimeType((m) => MediaRecorder.isTypeSupported(m));
        let rec: MediaRecorder;
        try {
          rec = new MediaRecorder(stream, {
            ...(mimeType ? { mimeType } : {}),
            audioBitsPerSecond: VOICE.audioBitsPerSecond,
          });
        } catch {
          stream.getTracks().forEach((t) => t.stop());
          setMessage('Couldn’t start recording.');
          return;
        }
        streamRef.current = stream;
        if (ctx) {
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = VOICE.fftSize;
          source.connect(analyser);
          sourceRef.current = source;
          analyserRef.current = analyser;
        }
        const chunks: Blob[] = [];
        chunksRef.current = chunks;
        rec.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        recorderRef.current = rec;
        rec.start(1000);
        writeJson(STORAGE_KEYS.recording, true);
        startSampling();
      })
      .catch(() => {
        if (attempt !== openingRef.current) return;
        setMic('denied');
        setMessage(DENIED_MESSAGE);
      });
  }, [startSampling]);

  const toggle = useCallback(() => {
    if (recStatus !== 'off') {
      discard();
      setRecStatus('off');
      setMessage(null);
      return;
    }
    const reason = unsupportedReason();
    if (reason) {
      setMessage(reason);
      return;
    }
    // Ask for the mic now (not mid-speech), then close it: it only opens while the timer runs.
    setAudioSession('auto');
    getAudioContext(); // unlock audio inside the tap (mobile autoplay rules)
    setRecStatus('arming');
    setMessage(null);
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((stream) => {
        stream.getTracks().forEach((t) => t.stop());
        setMic('granted');
        setRecStatus('armed');
      })
      .catch(() => {
        setMic('denied');
        setRecStatus('off');
        setMessage(DENIED_MESSAGE);
      });
  }, [recStatus, discard]);

  // Follow the timer: Start/Resume → open the mic and record a part, Stop → end the part and
  // close the mic, Reset → discard. The parts are joined on Save.
  useEffect(() => {
    if (status === 'idle') {
      discard();
      setMessage((m) => (m === RELOAD_MESSAGE ? null : m));
      if (recStatus === 'recording' || recStatus === 'paused') setRecStatus('armed');
      return;
    }
    if (recStatus === 'off' || recStatus === 'arming') return;
    if (status === 'running' && recStatus !== 'recording') {
      startPart();
      setRecStatus('recording');
    } else if (status === 'stopped' && recStatus === 'recording') {
      openingRef.current += 1; // cancel a mic still opening
      endPart();
      closeMic();
      setRecStatus('paused');
    }
  }, [status, recStatus, discard, startPart, endPart, closeMic]);

  const prepareForPlayback = useCallback(() => {
    if (recStatus === 'recording') return;
    suspendAudio();
    setAudioSession('playback');
  }, [recStatus]);

  const finish = useCallback(
    async (durationMs: number): Promise<FinishedRecording | null> => {
      openingRef.current += 1;
      endPart();
      closeMic();
      await Promise.all(pendingRef.current);
      const parts = partsRef.current;
      const profile = profileRef.current;
      partsRef.current = [];
      pendingRef.current = [];
      profileRef.current = emptyProfile();
      setLiveProfile(emptyProfile());
      writeJson(STORAGE_KEYS.recording, false);
      setRecStatus('armed');
      if (parts.length === 0) return null;
      const blob = parts.length === 1 ? parts[0] : await joinParts(parts);
      return { blob, profile, durationMs };
    },
    [endPart, closeMic],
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
