/**
 * One cartoon session (TASK-026; was the Player effect of TASK-006/017). Owns the single
 * YouTube player from Watch to Back: React only hands it new props with `update()`, so a
 * Firestore snapshot, the 30 s minutes save or a clock tick never recreates the iframe.
 * Everything outside (YouTube, Firestore, prefs, sound, the page) comes in as `deps`, so
 * the whole session runs in unit tests with a fake player and fake timers.
 *
 * - Only playing time counts (watch.ts meters); saved every 30 s and on dispose.
 * - A video playing 30 s, or to its end, goes on today's `played` (TASK-017).
 * - The time shown is the allowance or the time to go, whichever comes first (TASK-045);
 *   only the allowance ends the session (Home opens Time to go at leave time).
 * - Stalls recover in steps (stall.ts): play again, reload at the same second, skip.
 * - A video YouTube refuses is skipped; its own errors flag it (`tvError`) for the admin.
 *   A player error (5) first reloads the video once where it was.
 */
import { SMOOTH_PLAY_MS, isSlowBurst } from '@tada/shared';
import { PLAYED_AFTER_MS } from './mix';
import { NO_STALL, errorMarks, stallStep, type Stall } from './stall';
import {
  SAVE_EVERY_MS,
  leftBeforeLeaving,
  leftMs,
  minutesToSave,
  newMeter,
  pause,
  play,
  startingUsedMs,
  stepIndex,
  usedMs,
  warningDue,
  type Meter,
} from './watch';
import { YT_STATE, type YtHandlers, type YtPlayer } from './youtube';

export type SessionPhase = 'starting' | 'playing' | 'done' | 'broken';

/** The part of a video doc the session needs. */
export interface SessionVideo {
  id: string;
  youtubeId: string;
  /** Set when a TV found it can't play (TASK-026): left out of the session. */
  tvError?: unknown;
}

export interface SessionDeps {
  createPlayer(el: HTMLElement, youtubeId: string, h: YtHandlers): Promise<YtPlayer>;
  now(): number;
  /** This TV's exact milliseconds watched today (watch.ts), or null. */
  readLocalMs(): Promise<number | null>;
  writeLocalMs(ms: number): void;
  /** Today's order of video doc ids (todayMix.ts). */
  todaysOrder(videoIds: string[]): Promise<string[]>;
  saveMinutes(minutes: number): void;
  markPlayed(videoId: string): void;
  /** Flags the video doc "can't play on TV". */
  markBroken(videoId: string, code: number): void;
  chime(): void;
  /** More than 3 stall recoveries in 5 minutes (TASK-027): once per session. */
  reportSlow(): void;
  /** The session played ≥ 5 min with no slow burst (TASK-027): on close. */
  reportSmooth(): void;
  visible(): boolean;
  log(event: string, detail?: Record<string, unknown>): void;
}

export interface SessionView {
  phase(p: SessionPhase): void;
  left(ms: number): void;
  paused(p: boolean): void;
  warn(w: boolean): void;
  /** The YouTube id on screen (data-video, for tests and the log). */
  video(youtubeId: string): void;
}

export interface SessionProps {
  videos: readonly SessionVideo[];
  limitMinutes: number;
  /** days/{today}.minutesWatched when the player opened. */
  savedMinutes: number | undefined;
  /** Today's leave time (epoch ms); null or missing when there is none. */
  leaveAt?: number | null;
}

export const TICK_MS = 500;
export const WARN_SHOW_MS = 6000;
/** A video that won't play (removed, not embeddable) is skipped after this. */
export const SKIP_AFTER_MS = 1500;
/** YouTube's HTML5 player error: often passing, so the video gets one reload first. */
export const TRANSIENT_ERROR = 5;

export class PlayerSession {
  private player: YtPlayer | null = null;
  private meter: Meter | null = null;
  /** This session's video ids (today's mix, then new ones), looping. */
  private order: string[] = [];
  private index = 0;
  /** Playing time of the current video, for `played`. */
  private clip = newMeter(0);
  private clipId: string | null = null;
  private clipMarked = false;
  /** Where the current video was, last seen while playing (seconds). */
  private clipAt = 0;
  /** Error 5 already reloaded this video once. */
  private clipReloaded = false;
  /** The last direction moved, so a broken video is skipped the same way. */
  private direction = 1;
  private errors = 0;
  /** Videos YouTube refused in this session. */
  private broken = new Set<string>();
  private lastState: number | null = null;
  /** False once the kid paused with OK (or the time is up). */
  private wantPlaying = true;
  private stall: Stall = NO_STALL;
  /** When each stall recovery step was taken (TASK-027). */
  private recoveries: number[] = [];
  private slowReported = false;
  /** Watched before this session, to know what this session played. */
  private startUsedMs = 0;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private tick: ReturnType<typeof setInterval> | undefined;
  private lastSave = 0;
  private lastSavedMinutes: number;
  private prevLeft = Infinity;
  private warned = false;
  private finished = false;
  private disposed = false;
  /** How many players this session made: always 1 (tested). */
  playersCreated = 0;

  constructor(
    private props: SessionProps,
    private readonly deps: SessionDeps,
    private readonly view: SessionView,
  ) {
    this.lastSavedMinutes = props.savedMinutes ?? -1;
  }

  /** New props from React (videos, the limit). Never touches the player. */
  update(props: SessionProps): void {
    this.props = props;
  }

  async start(frame: HTMLElement, makeEl: () => HTMLElement): Promise<void> {
    const d = this.deps;
    const local = await d.readLocalMs();
    if (this.disposed) return;
    this.meter = newMeter(startingUsedMs(this.props.savedMinutes, local));
    this.startUsedMs = this.meter.usedMs;
    const allowance = leftMs(this.props.limitMinutes, this.meter.usedMs);
    this.prevLeft = this.shownLeft(allowance);
    this.view.left(this.prevLeft);
    if (allowance <= 0) {
      this.finished = true;
      this.wantPlaying = false;
      return this.view.phase('done');
    }
    this.order = await d.todaysOrder(this.props.videos.map((v) => v.id));
    if (this.disposed) return;
    this.index = this.order.findIndex((_, i) => this.videoAt(i) !== undefined);
    const first = this.index < 0 ? undefined : this.videoAt(this.index);
    if (!first) {
      d.log('nothing to play', { order: this.order.length });
      return this.view.phase('broken');
    }
    this.startClip(first.id);
    // YouTube replaces this element with its iframe; React never renders into the frame.
    const el = makeEl();
    frame.replaceChildren(el);
    this.view.video(first.youtubeId);
    this.view.phase('playing');
    this.lastSave = d.now();
    this.tick = setInterval(() => this.check(), TICK_MS);
    this.playersCreated += 1;
    d.log('open', { video: first.youtubeId, order: this.order.length });
    const player = await d.createPlayer(el, first.youtubeId, {
      onReady: (p) => {
        d.log('ready');
        p.unMute();
        p.setVolume(100);
        if (this.wantPlaying) p.playVideo();
      },
      onState: (s) => this.onState(s),
      onError: (code) => this.onError(code),
    });
    if (this.disposed) return player.destroy();
    this.player = player;
  }

  /** OK: pause or play. */
  toggle(): void {
    const p = this.player;
    if (!p || this.finished) return;
    if (p.getPlayerState() === YT_STATE.playing) {
      this.wantPlaying = false;
      p.pauseVideo();
      this.deps.log('pause (OK)');
    } else {
      this.wantPlaying = true;
      p.playVideo();
      this.deps.log('play (OK)');
    }
  }

  /** Left/Right: the previous or next video. */
  move(delta: number): void {
    if (this.finished) return;
    this.wantPlaying = true;
    this.go(delta, 'remote');
  }

  /** The page was hidden or shown again. */
  visibility(): void {
    if (!this.player || this.finished) return;
    if (!this.deps.visible()) {
      this.deps.log('hidden');
      this.player.pauseVideo();
    } else if (this.wantPlaying) {
      this.deps.log('visible');
      this.player.playVideo();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    clearInterval(this.tick);
    for (const t of this.timers) clearTimeout(t);
    if (this.meter) {
      this.meter = pause(this.meter, this.deps.now());
      this.persist();
      if (!this.slowReported && this.meter.usedMs - this.startUsedMs >= SMOOTH_PLAY_MS)
        this.deps.reportSmooth();
    }
    this.deps.log('close');
    this.player?.destroy();
    this.player = null;
  }

  // ---------- inside ----------

  private later(fn: () => void, ms: number) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      if (!this.disposed) fn();
    }, ms);
    this.timers.add(t);
  }

  private shownLeft(allowance: number): number {
    return leftBeforeLeaving(allowance, this.deps.now(), this.props.leaveAt ?? null);
  }

  private markClip() {
    if (!this.clipId || this.clipMarked) return;
    this.clipMarked = true;
    this.deps.markPlayed(this.clipId);
  }

  private videoAt(i: number): SessionVideo | undefined {
    const id = this.order[i];
    if (id === undefined || this.broken.has(id)) return undefined;
    const v = this.props.videos.find((x) => x.id === id);
    return v && !v.tvError ? v : undefined;
  }

  private startClip(id: string) {
    this.clip = newMeter(0);
    this.clipId = id;
    this.clipMarked = false;
    this.clipAt = 0;
    this.clipReloaded = false;
    this.stall = NO_STALL;
    this.lastState = null;
  }

  private current(): SessionVideo | undefined {
    return this.videoAt(this.index);
  }

  private go(delta: number, why: string) {
    const p = this.player;
    if (!p || this.order.length === 0) return;
    this.direction = delta;
    // Skip videos removed in the admin, or broken, since this session started.
    for (let tries = 0; tries < this.order.length; tries++) {
      this.index = stepIndex(this.index, this.order.length, delta);
      const v = this.videoAt(this.index);
      if (!v) continue;
      this.startClip(v.id);
      this.view.video(v.youtubeId);
      this.deps.log('load', { video: v.youtubeId, why });
      p.loadVideoById(v.youtubeId);
      return;
    }
    this.deps.log('nothing left to play');
    this.view.phase('broken');
  }

  private onState(s: number) {
    const d = this.deps;
    this.lastState = s;
    d.log('state', { s, video: this.current()?.youtubeId });
    if (!this.meter) return;
    const now = d.now();
    if (s === YT_STATE.playing) {
      if (this.finished) return this.player?.stopVideo();
      this.errors = 0;
      this.meter = play(this.meter, now);
      this.clip = play(this.clip, now);
    } else {
      this.meter = pause(this.meter, now);
      this.clip = pause(this.clip, now);
    }
    this.view.paused(s === YT_STATE.paused && !this.wantPlaying);
    if (s === YT_STATE.ended) {
      // Shorter than 30 s: it had its turn too, or the rotation would never move past it.
      if (this.clip.usedMs > 0) this.markClip();
      this.go(1, 'ended'); // the list loops
    }
    this.check();
  }

  private onError(code: number) {
    const d = this.deps;
    const now = d.now();
    if (this.meter) this.meter = pause(this.meter, now);
    this.clip = pause(this.clip, now);
    const v = this.current();
    d.log('error', { code, video: v?.youtubeId });
    if (v && errorMarks(code)) {
      this.broken.add(v.id);
      d.markBroken(v.id, code);
    }
    // A passing player error (5): reload this video once where it was, then skip.
    if (code === TRANSIENT_ERROR && v && !this.clipReloaded) {
      this.clipReloaded = true;
      this.stall = NO_STALL;
      const at = Math.floor(this.clipAt);
      this.later(() => {
        d.log('reload', { video: v.youtubeId, at, why: `error ${code}` });
        this.player?.loadVideoById(v.youtubeId, at);
      }, SKIP_AFTER_MS);
      return;
    }
    this.errors += 1;
    if (this.errors >= this.order.length) {
      this.view.phase('broken');
      return;
    }
    this.stall = NO_STALL;
    this.later(() => this.go(this.direction, `error ${code}`), SKIP_AFTER_MS);
  }

  private persist() {
    if (!this.meter) return;
    const used = usedMs(this.meter, this.deps.now());
    this.deps.writeLocalMs(Math.round(used));
    const minutes = minutesToSave(used);
    if (minutes !== this.lastSavedMinutes) {
      this.lastSavedMinutes = minutes;
      this.deps.saveMinutes(minutes);
    }
    this.lastSave = this.deps.now();
  }

  private finish() {
    if (this.finished) return;
    this.finished = true;
    this.wantPlaying = false;
    if (this.meter) this.meter = pause(this.meter, this.deps.now());
    try {
      this.player?.stopVideo();
    } catch {
      // player not ready
    }
    this.persist();
    this.deps.log('time is up');
    this.view.left(0);
    this.view.phase('done');
  }

  /** Every tick and state change: played, the warning, the limit, saving, stalls. */
  private check() {
    if (!this.meter || this.finished || this.disposed) return;
    const d = this.deps;
    const now = d.now();
    if (usedMs(this.clip, now) >= PLAYED_AFTER_MS) this.markClip();
    const allowance = leftMs(this.props.limitMinutes, usedMs(this.meter, now));
    const l = this.shownLeft(allowance);
    if (warningDue(this.prevLeft, l, this.warned)) {
      this.warned = true;
      d.chime();
      this.view.warn(true);
      this.later(() => this.view.warn(false), WARN_SHOW_MS);
    }
    this.prevLeft = l;
    this.view.left(l);
    if (allowance <= 0) return this.finish();
    if (now - this.lastSave >= SAVE_EVERY_MS) this.persist();
    if (this.lastState === YT_STATE.playing && this.player)
      this.clipAt = safe(() => this.player!.getCurrentTime(), this.clipAt);
    this.recover(now);
  }

  private recover(now: number) {
    const p = this.player;
    if (!p) return;
    const r = stallStep(this.stall, {
      now,
      state: this.lastState,
      wantPlaying: this.wantPlaying,
      visible: this.deps.visible(),
    });
    this.stall = r.stall;
    if (!r.action) return;
    const v = this.current();
    this.deps.log('stall', { action: r.action, state: this.lastState, video: v?.youtubeId });
    this.recoveries = [...this.recoveries.filter((t) => now - t < 10 * 60_000), now];
    if (!this.slowReported && isSlowBurst(this.recoveries, now)) {
      this.slowReported = true;
      this.deps.log('slow tv');
      this.deps.reportSlow();
    }
    if (r.action === 'retry') p.playVideo();
    else if (r.action === 'reload' && v) {
      const at = Math.max(0, Math.floor(safe(() => p.getCurrentTime(), this.clipAt) || this.clipAt));
      p.loadVideoById(v.youtubeId, at);
    } else if (r.action === 'skip') this.go(this.direction, 'stalled');
  }
}

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}
