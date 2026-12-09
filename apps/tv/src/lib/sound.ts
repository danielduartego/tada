/**
 * Built-in audio (recorded clips from scripts/make-audio.sh, no speech synthesis: the
 * Android WebView doesn't support it reliably). Played with Web Audio, which the WebView
 * may keep suspended until a key press, so `unlockAudio` runs on the first key.
 *
 * Two channels: voice (one clip at a time; a task prompt waits for praise or a warning
 * that is still playing, and replaces an earlier prompt) and effects (the cheer).
 */
import type { VoiceLine } from './game';
import { getPref, setPref } from './prefs';

const URLS = import.meta.glob<string>('../assets/audio/*.m4a', {
  eager: true,
  query: '?url',
  import: 'default',
});

/**
 * Team Quest clips (GAME_CLIPS keys). Only their URLs are bundled here; the audio itself
 * loads when the game opens (preloadClips), not with the routine clips at unlockAudio.
 */
const GAME_URLS = import.meta.glob<string>('../assets/audio/game/*.m4a', {
  eager: true,
  query: '?url',
  import: 'default',
});

export type Clip =
  | 'cheer'
  | 'great-job'
  | 'all-done'
  | 'warn-10'
  | 'warn-5'
  | 'warn-1'
  | 'time-to-go'
  | `prompt-${string}`
  | `game/${string}`;

const urlOf = (clip: Clip) =>
  (clip.startsWith('game/') ? GAME_URLS : URLS)[`../assets/audio/${clip}.m4a`];

/** A Team Quest clip by its GAME_CLIPS key. */
export const gameClip = (key: string): Clip => `game/${key}`;

/** The game/ clip keys that have a file (the sound test checks them against GAME_CLIPS). */
export const GAME_CLIP_FILES = Object.keys(GAME_URLS).map((p) => p.replace(/^.*\/(.+)\.m4a$/, '$1'));


/** The focus prompt for a task icon key, or null when we have no clip (stays silent). */
export function promptFor(icon: string): Clip | null {
  const clip: Clip = `prompt-${icon}`;
  return urlOf(clip) ? clip : null;
}

const PREF = 'tada.sound';
let enabled = true;
let ctx: AudioContext | null = null;
const buffers = new Map<Clip, Promise<AudioBuffer | null>>();
let prompt: AudioBufferSourceNode | null = null;
/** A parent's recorded clip playing as the prompt (an <audio> element, no CORS needed). */
let promptEl: HTMLAudioElement | null = null;
let promptTimer: ReturnType<typeof setTimeout> | null = null;
/** ctx time when the current praise/warning voice clip ends. */
let priorityEndsAt = 0;

/** What played (or was skipped), for the browser test run and debugging. */
export const soundLog: string[] = [];
if (import.meta.env.DEV) (globalThis as { __tadaSounds?: string[] }).__tadaSounds = soundLog;

/**
 * Sound off mutes cheers, chimes and the routine's voice. Team Quest's voice always plays
 * (TASK-018): the kids can't read yet, so a silent game can't be played.
 */
export const voiceAllowed = (channel: 'game' | 'routine', soundIsOn: boolean): boolean =>
  channel === 'game' || soundIsOn;

export async function loadSoundSetting(): Promise<boolean> {
  enabled = (await getPref(PREF)) !== 'off';
  return enabled;
}

export const soundOn = () => enabled;

export async function setSoundOn(on: boolean): Promise<void> {
  enabled = on;
  if (!on) stopPrompt();
  await setPref(PREF, on ? 'on' : 'off');
}

function load(clip: Clip): Promise<AudioBuffer | null> {
  let p = buffers.get(clip);
  if (!p) {
    const url = urlOf(clip);
    p =
      url && ctx
        ? fetch(url)
            .then((r) => r.arrayBuffer())
            .then((b) => ctx!.decodeAudioData(b))
            .catch(() => null)
        : Promise.resolve(null);
    if (ctx) buffers.set(clip, p);
  }
  return p;
}

/** Start fetching and decoding clips now (the game's, when it opens; the next prompt). */
export function preloadClips(clips: readonly Clip[]): void {
  if (!ctx) return;
  for (const c of clips) void load(c);
}

/** Create or resume the audio context. Call from a key handler (a user gesture). */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      for (const path of Object.keys(URLS)) {
        void load(path.replace(/^.*\/(.+)\.m4a$/, '$1') as Clip);
      }
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function stopPrompt() {
  try {
    prompt?.stop();
  } catch {
    // already stopped
  }
  prompt = null;
  if (promptTimer) clearTimeout(promptTimer);
  promptTimer = null;
  promptEl?.pause();
  promptEl = null;
}

/**
 * A task prompt: the parent's own clip (`audioUrl`) first, else or on any failure the
 * built-in clip for the icon. Like `play(…, 'prompt')`, it replaces an earlier prompt and
 * waits for praise or a warning that is still playing.
 */
export function playPrompt(audioUrl: string | undefined, fallback: Clip | null): void {
  if (!audioUrl) {
    if (fallback) play(fallback, 'prompt');
    return;
  }
  if (!enabled || !ctx || ctx.state !== 'running') {
    soundLog.push('skip custom');
    return;
  }
  stopPrompt();
  soundLog.push('play custom');
  const el = new Audio(audioUrl);
  el.preload = 'auto';
  promptEl = el;
  let fellBack = false;
  const fallBack = () => {
    if (fellBack || promptEl !== el) return;
    fellBack = true;
    promptEl = null;
    soundLog.push('custom failed');
    if (fallback) play(fallback, 'prompt');
  };
  el.onerror = fallBack;
  const wait = Math.max(0, (priorityEndsAt - ctx.currentTime) * 1000);
  promptTimer = setTimeout(() => {
    promptTimer = null;
    if (promptEl === el) el.play().catch(fallBack);
  }, wait);
}

/**
 * Plays a clip. `kind`: 'effect' (cheer, overlaps), 'priority' (praise, warnings; queue
 * after each other and cut a prompt), 'prompt' (task prompt; replaces an earlier prompt,
 * waits for priority voice).
 */
export function play(clip: Clip, kind: 'effect' | 'priority' | 'prompt'): void {
  if (!enabled || !ctx || ctx.state !== 'running') {
    soundLog.push(`skip ${clip}`);
    return;
  }
  const c = ctx;
  soundLog.push(`play ${clip}`);
  if (kind !== 'effect') stopPrompt();
  void load(clip).then((buf) => {
    if (!buf || !enabled) return;
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(c.destination);
    const start = kind === 'effect' ? c.currentTime : Math.max(c.currentTime, priorityEndsAt);
    if (kind === 'priority') priorityEndsAt = start + buf.duration;
    if (kind === 'prompt') {
      stopPrompt();
      prompt = src;
    }
    src.start(start);
  });
}

// ---------- Team Quest's voice: one line at a time, always on ----------

let line = 0;
let lineStop: (() => void) | null = null;

/** Stop the game's current line (leaving the game, or a new line replacing it). */
export function stopGameVoice(): void {
  line += 1;
  lineStop?.();
  lineStop = null;
}

/** Fetch a kid's name clip ahead of their turn (the browser caches it). */
export function preloadUrl(url: string | undefined): void {
  if (!url) return;
  const a = new Audio();
  a.preload = 'auto';
  a.src = url;
}

/** Plays one part and resolves when it ends (or fails: the line goes on without it). */
function playPart(part: VoiceLine[number], me: number): Promise<void> {
  return new Promise((resolve) => {
    if (me !== line || !ctx) return resolve();
    if ('url' in part) {
      // A name clip from Storage: an <audio> element, like the parents' task clips (no CORS).
      // "say url mila-name" / "say url your-turn.mp3" (the file, for the test runs).
      soundLog.push(`say url ${decodeURIComponent(part.url.split('?')[0]!).split('/').pop()}`);
      const el = new Audio(part.url);
      lineStop = () => {
        el.pause();
        resolve();
      };
      el.onended = () => resolve();
      el.onerror = () => {
        soundLog.push('name failed');
        resolve();
      };
      el.play().catch(() => resolve());
      return;
    }
    const clip = gameClip(part.game);
    soundLog.push(`say ${clip}`);
    const c = ctx;
    void load(clip).then((buf) => {
      if (!buf || me !== line) return resolve();
      const src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.onended = () => resolve();
      lineStop = () => {
        try {
          src.stop();
        } catch {
          // not started or already stopped
        }
        resolve();
      };
      src.start(Math.max(c.currentTime, priorityEndsAt));
    });
  });
}

/**
 * Team Quest says `parts` one after another (a name clip, "Your turn!", the question),
 * replacing whatever line it was saying. Ignores Sound off (voiceAllowed).
 */
export function sayGame(parts: VoiceLine): void {
  stopGameVoice();
  if (parts.length === 0) return;
  if (!voiceAllowed('game', enabled) || !ctx || ctx.state !== 'running') {
    soundLog.push('skip game voice');
    return;
  }
  const me = line;
  void (async () => {
    for (const part of parts) {
      if (me !== line) return;
      await playPart(part, me);
    }
    if (me === line) lineStop = null;
  })();
}

/** A soft two-note chime (the player's "2 minutes left"), synthesized so it needs no clip. */
export function chime(): void {
  if (!enabled || !ctx || ctx.state !== 'running') {
    soundLog.push('skip chime');
    return;
  }
  soundLog.push('play chime');
  const c = ctx;
  [880, 1318.5].forEach((hz, i) => {
    const at = c.currentTime + i * 0.28;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    osc.connect(gain).connect(c.destination);
    osc.start(at);
    osc.stop(at + 0.95);
  });
}
