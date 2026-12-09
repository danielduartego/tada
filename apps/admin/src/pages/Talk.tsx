import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { liveGameDoc, type LiveGame } from '@tada/shared';
import { answerByVoice } from '../lib/api';
import { errorText } from '../lib/format';
import { useLiveDoc, useNow } from '../lib/live';
import {
  IDLE,
  MAX_HOLD_MS,
  JUDGED_MS,
  RESULT_MS,
  liveTurn,
  pickMimeType,
  talkLabel,
  talkStep,
  type TalkEvent,
  type TalkState,
} from '../lib/talk';
import { Icon } from '../ui/Icon';

type Mic = 'ask' | 'ready' | 'denied' | 'unsupported';
const MIC_OK = 'tada.micOk';
/** How far outside the button a finger may wander before the recording is cancelled. */
const SLIDE_MARGIN = 24;

function storedMicOk(): boolean {
  try {
    return localStorage.getItem(MIC_OK) === '1';
  } catch {
    return false;
  }
}

function initialMic(): Mic {
  if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia)
    return 'unsupported';
  return storedMicOk() ? 'ready' : 'ask';
}

const toBase64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
    r.onerror = () => reject(r.error ?? new Error('read failed'));
    r.readAsDataURL(blob);
  });

/** The "tada talk" home screen shortcut: its own manifest, name and icon while open. */
function useTalkShortcut() {
  useEffect(() => {
    const added: Element[] = [];
    const set = (sel: string, make: () => HTMLElement, attr: string, value: string) => {
      let el = document.head.querySelector<HTMLElement>(sel);
      const old = el?.getAttribute(attr) ?? null;
      if (!el) {
        el = make();
        document.head.appendChild(el);
        added.push(el);
      }
      el.setAttribute(attr, value);
      return () => old !== null && el.setAttribute(attr, old);
    };
    const link = (rel: string) => () => Object.assign(document.createElement('link'), { rel });
    const meta = (name: string) => () => Object.assign(document.createElement('meta'), { name });
    const undo = [
      set('link[rel="manifest"]', link('manifest'), 'href', '/talk.webmanifest'),
      set('link[rel="apple-touch-icon"]', link('apple-touch-icon'), 'href', '/talk-icon.png'),
      set(
        'meta[name="apple-mobile-web-app-title"]',
        meta('apple-mobile-web-app-title'),
        'content',
        'tada talk',
      ),
      set(
        'meta[name="apple-mobile-web-app-capable"]',
        meta('apple-mobile-web-app-capable'),
        'content',
        'yes',
      ),
    ];
    const title = document.title;
    document.title = 'tada talk';
    return () => {
      undo.forEach((f) => f());
      added.forEach((el) => el.remove());
      document.title = title;
    };
  }, []);
}

/**
 * The microphone and MediaRecorder behind the button. The stream is kept while the page is
 * open (a press records at once); a recording lives only in memory until it is sent.
 */
class Recorder {
  private media: MediaStream | null = null;
  private rec: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private cap: ReturnType<typeof setTimeout> | undefined;
  private turnId: string | null = null;
  private startedAt = 0;

  constructor(
    private readonly on: {
      step: (e: TalkEvent) => void;
      listening: () => boolean;
      denied: () => void;
    },
  ) {}

  async stream(): Promise<MediaStream> {
    if (this.media?.active) return this.media;
    this.media = await navigator.mediaDevices.getUserMedia({ audio: true });
    return this.media;
  }

  async start(turnId: string | null): Promise<void> {
    this.turnId = turnId;
    this.chunks = [];
    let s: MediaStream;
    try {
      s = await this.stream();
    } catch {
      this.on.denied();
      this.on.step({ type: 'cancel' });
      return;
    }
    // Let go while the microphone was starting: nothing to record.
    if (!this.on.listening()) return;
    const type = pickMimeType((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(s, type ? { mimeType: type } : undefined);
    rec.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.chunks.push(ev.data);
    };
    this.rec = rec;
    this.startedAt = performance.now();
    rec.start();
    clearTimeout(this.cap);
    this.cap = setTimeout(() => this.on.step({ type: 'cap' }), MAX_HOLD_MS);
  }

  stop(send: boolean): void {
    clearTimeout(this.cap);
    const rec = this.rec;
    this.rec = null;
    if (!rec || rec.state === 'inactive') {
      if (send) this.on.step({ type: 'fail', text: 'Hold the button while you talk.' });
      return;
    }
    rec.onstop = () => {
      const blob = new Blob(this.chunks, { type: rec.mimeType || 'audio/webm' });
      this.chunks = [];
      if (!send) return;
      const turnId = this.turnId;
      const seconds = Math.round((performance.now() - this.startedAt) / 100) / 10;
      if (!turnId) return this.on.step({ type: 'fail', text: 'Start Team Quest on the TV' });
      void toBase64(blob)
        .then((audio) =>
          answerByVoice({
            turnId,
            audio,
            mimeType: blob.type.split(';')[0] || 'audio/webm',
            seconds,
          }),
        )
        .then(
          (r) =>
            this.on.step({
              type: 'result',
              heard: r.heard,
              option: r.option,
              answerId: r.answerId,
            }),
          (err: unknown) => this.on.step({ type: 'fail', text: errorText(err) }),
        );
    };
    rec.stop();
  }

  /** Stops any recording and turns the microphone off. */
  release(): void {
    clearTimeout(this.cap);
    if (this.rec && this.rec.state !== 'inactive') {
      this.rec.onstop = null;
      this.rec.stop();
    }
    this.rec = null;
    this.media?.getTracks().forEach((t) => t.stop());
    this.media = null;
  }
}

/**
 * Talk (TASK-021): the phone is Team Quest's microphone (the Fire TV remote's mic belongs to
 * Alexa). One big button: hold to talk, release to send, slide off to cancel. Above it,
 * whose turn it is and the question, live from the TV.
 */
export function Talk({ familyId }: { familyId: string }) {
  useTalkShortcut();
  const live = useLiveDoc<LiveGame>(liveGameDoc(familyId));
  const now = useNow(15_000);
  const turn = liveTurn(live, now);
  const [mic, setMic] = useState<Mic>(initialMic);
  const [state, setState] = useState<TalkState>(IDLE);

  const stateRef = useRef<TalkState>(IDLE);
  const recorder = useRef<Recorder | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const turnRef = useRef(turn);
  useEffect(() => {
    turnRef.current = turn;
  });

  // ---- the state machine; its effects drive the recorder ----
  const step = useCallback((e: TalkEvent) => {
    const r = talkStep(stateRef.current, e);
    stateRef.current = r.state;
    setState(r.state);
    if (r.effect === 'start') void recorder.current?.start(turnRef.current?.turnId ?? null);
    else if (r.effect === 'send' || r.effect === 'discard')
      recorder.current?.stop(r.effect === 'send');
  }, []);

  useEffect(() => {
    const rec = new Recorder({
      step,
      listening: () => stateRef.current.kind === 'listening',
      denied: () => setMic('denied'),
    });
    recorder.current = rec;
    // Let go of the microphone when the page is hidden or closed (the phone's mic light).
    const onHide = () => {
      if (document.visibilityState !== 'hidden') return;
      if (stateRef.current.kind === 'listening') step({ type: 'cancel' });
      rec.release();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      rec.release();
      recorder.current = null;
    };
  }, [step]);

  // The result stays a moment (the TV's "Right!" / "Try again" for 2 s), then idle again.
  useEffect(() => {
    if (!['heard', 'missed', 'error', 'judged'].includes(state.kind)) return;
    const t = setTimeout(
      () => step({ type: 'reset' }),
      state.kind === 'judged' ? JUDGED_MS : RESULT_MS,
    );
    return () => clearTimeout(t);
  }, [state, step]);

  // The TV judged the card (TASK-023); it may arrive before or after our own answer.
  const verdict = live?.voiceResult;
  useEffect(() => {
    if (verdict && state.kind === 'heard')
      step({ type: 'judged', answerId: verdict.answerId, right: verdict.right });
  }, [verdict, state, step]);

  const allowMic = async () => {
    try {
      await recorder.current?.stream();
      try {
        localStorage.setItem(MIC_OK, '1');
      } catch {
        // private mode: ask again next time
      }
      setMic('ready');
    } catch {
      setMic('denied');
    }
  };

  const gameOn = turn !== null;
  const usable = gameOn && mic === 'ready';
  const busy = state.kind === 'listening' || state.kind === 'sending';

  const press = (e: PointerEvent<HTMLButtonElement>) => {
    if (!usable || e.button > 0) return;
    e.preventDefault();
    navigator.vibrate?.(15);
    step({ type: 'press', now: performance.now() });
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (stateRef.current.kind !== 'listening') return;
    const r = button.current?.getBoundingClientRect();
    if (!r) return;
    const m = SLIDE_MARGIN;
    if (
      e.clientX < r.left - m ||
      e.clientX > r.right + m ||
      e.clientY < r.top - m ||
      e.clientY > r.bottom + m
    )
      step({ type: 'cancel' });
  };

  const label =
    mic === 'unsupported'
      ? "This browser can't record. Try Safari or Chrome."
      : mic === 'denied'
        ? 'The microphone is blocked. Allow it for this site in the browser settings.'
        : talkLabel(state, gameOn);

  return (
    <div className="talk">
      <p className="talk-turn" aria-live="polite">
        {turn?.line ?? ''}
      </p>
      <button
        ref={button}
        type="button"
        className={`talk-btn ${state.kind}`}
        disabled={!usable && !busy}
        aria-label="Hold to talk"
        onPointerDown={press}
        onPointerUp={() => step({ type: 'release', now: performance.now() })}
        onPointerMove={move}
        onPointerCancel={() => step({ type: 'cancel' })}
        onPointerLeave={(e) => e.pointerType === 'mouse' && step({ type: 'cancel' })}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && usable) {
            e.preventDefault();
            step({ type: 'press', now: performance.now() });
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') step({ type: 'release', now: performance.now() });
        }}
      >
        <span className="talk-ring" aria-hidden />
        <Icon name="mic" size={96} stroke={2.2} />
      </button>
      <p
        className={`talk-status ${state.kind}${state.kind === 'judged' ? (state.right ? ' right' : ' wrong') : ''}`}
        role="status"
      >
        {label}
      </p>
      {mic === 'ask' && (
        <div className="talk-ask card">
          <p>
            To answer by voice, tada needs the microphone. What it hears is turned into text and
            deleted right away.
          </p>
          <button type="button" className="btn primary" onClick={() => void allowMic()}>
            Turn on the microphone
          </button>
        </div>
      )}
    </div>
  );
}
