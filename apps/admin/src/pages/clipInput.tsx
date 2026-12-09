/**
 * Recording or uploading a short voice clip, shared by a task's voice (TASK-010) and a
 * kid's name voice (TASK-018): the phone's mic for up to 10 s, or an audio file. Checks are
 * in lib/audio.ts (pure, tested).
 */
import { useEffect, useRef, useState } from 'react';
import { CLIP_MAX_SECONDS, clipProblem, recorderType } from '../lib/audio';
import { clock } from '../lib/summaries';
import { Icon } from '../ui/Icon';

/** How long a file plays, from its metadata; NaN if the browser can't tell. */
function fileSeconds(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const a = new Audio();
    const done = (s: number) => {
      URL.revokeObjectURL(url);
      resolve(s);
    };
    a.preload = 'metadata';
    a.onloadedmetadata = () => done(a.duration);
    a.onerror = () => done(NaN);
    a.src = url;
  });
}

/**
 * Record and Upload buttons (and the countdown while recording). `onClip` gets a clip that
 * passed the checks, with its length in seconds (NaN if unknown).
 */
export function ClipButtons({
  hasClip,
  onClip,
  onBusy,
}: {
  /** Says "Record again" instead of "Record". */
  hasClip: boolean;
  onClip: (blob: Blob, seconds: number) => void;
  /** Recording started or stopped (to disable other buttons meanwhile). */
  onBusy?: (recording: boolean) => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const rec = useRef<{ recorder: MediaRecorder; timers: number[]; started: number } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const canRecord = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  useEffect(
    () => () => {
      // Leaving the page mid-recording: stop the mic.
      const r = rec.current;
      if (r && r.recorder.state !== 'inactive') r.recorder.stop();
    },
    [],
  );

  const record = async () => {
    setProblem(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setProblem('tada needs the microphone to record. Allow it in your browser and try again.');
      return;
    }
    const type = recorderType((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const seconds = rec.current ? (Date.now() - rec.current.started) / 1000 : NaN;
      rec.current?.timers.forEach((t) => clearTimeout(t));
      rec.current = null;
      setLeft(null);
      onBusy?.(false);
      const blob = new Blob(chunks, { type: recorder.mimeType || type || 'audio/webm' });
      const p = clipProblem({ type: blob.type, size: blob.size, seconds: null });
      if (p) setProblem(p);
      else onClip(blob, seconds);
    };
    const timers = Array.from({ length: CLIP_MAX_SECONDS }, (_, i) =>
      window.setTimeout(() => setLeft(CLIP_MAX_SECONDS - i - 1), (i + 1) * 1000),
    );
    timers.push(
      window.setTimeout(
        () => recorder.state !== 'inactive' && recorder.stop(),
        CLIP_MAX_SECONDS * 1000,
      ),
    );
    rec.current = { recorder, timers, started: Date.now() };
    setLeft(CLIP_MAX_SECONDS);
    onBusy?.(true);
    recorder.start();
  };

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null);
    const seconds = await fileSeconds(f);
    const p = clipProblem({ type: f.type, size: f.size, seconds });
    if (p) setProblem(p);
    else onClip(f, seconds);
    if (file.current) file.current.value = '';
  };

  const recording = left !== null;
  return (
    <>
      <div className="btn-row">
        {recording ? (
          <button
            type="button"
            className="btn recording"
            onClick={() => rec.current?.recorder.stop()}
          >
            <Icon name="mic" size={20} />
            Stop · {left}s
          </button>
        ) : (
          canRecord && (
            <button type="button" className="btn" onClick={() => void record()}>
              <Icon name="mic" size={20} />
              {hasClip ? 'Record again' : 'Record'}
            </button>
          )
        )}
        <button
          type="button"
          className="btn"
          disabled={recording}
          onClick={() => file.current?.click()}
        >
          <Icon name="upload" size={20} />
          Upload
        </button>
        <input
          ref={file}
          type="file"
          accept="audio/*"
          hidden
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>
      {problem && <p className="error">{problem}</p>}
    </>
  );
}

/** Bar heights for the waveform, the same for a clip every time (from its URL). */
function bars(url: string, n = 20): number[] {
  let h = 2166136261;
  for (let i = 0; i < url.length; i++) h = Math.imul(h ^ url.charCodeAt(i), 16777619);
  return Array.from({ length: n }, (_, i) => {
    h = Math.imul(h ^ (i + 1), 16777619);
    return 8 + ((h >>> 0) % 23);
  });
}

/** Play/pause, a waveform that fills as it plays, and the time. */
export function VoicePlayer({
  url,
  seconds,
  label = 'your clip',
}: {
  url: string;
  seconds?: number;
  /** For the button: "Play <label>". */
  label?: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState<number | null>(null);
  const total = length ?? seconds ?? 0;
  const heights = bars(url);
  const filled = total > 0 ? (at / total) * heights.length : 0;

  return (
    <div className="player">
      <button
        type="button"
        className="play"
        aria-label={playing ? `Pause ${label}` : `Play ${label}`}
        onClick={() => {
          const a = audio.current;
          if (!a) return;
          if (a.paused) void a.play().catch(() => setPlaying(false));
          else a.pause();
        }}
      >
        <Icon name={playing ? 'pause' : 'play'} size={20} />
      </button>
      <div className="wave" aria-hidden>
        {heights.map((h, i) => (
          <span key={i} className={i < filled ? 'on' : undefined} style={{ height: h }} />
        ))}
      </div>
      <span className="player-time">{clock(playing || at > 0 ? at : total)}</span>
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d)) setLength(d);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          setAt(0);
        }}
      />
    </div>
  );
}
