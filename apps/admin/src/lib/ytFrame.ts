/**
 * Check videos' IFrame half (TASK-026): loads the YouTube IFrame API once and tries one
 * video in a hidden, muted player, the way the TV embeds it. DOM only (the verdict is in
 * videoCheck.ts).
 */
import type { FrameResult } from './videoCheck';

interface YtLite {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width: string;
      height: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady: () => void;
        onStateChange: (e: { data: number }) => void;
        onError: (e: { data: number }) => void;
      };
    },
  ) => { destroy(): void };
}

declare global {
  interface Window {
    YT?: YtLite;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YtLite> | null = null;

function loadApi(): Promise<YtLite> {
  api ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      api = null;
      reject(new Error('YouTube could not load'));
    };
    document.head.appendChild(s);
  });
  return api;
}

/** After the player is ready, this long without an error counts as playable. */
const QUIET_MS = 6000;
const TIMEOUT_MS = 20_000;
const PLAYING = 1;

/** Tries `youtubeId` in a hidden player inside `host`; never throws. */
export async function frameCheck(host: HTMLElement, youtubeId: string): Promise<FrameResult> {
  let YT: YtLite;
  try {
    YT = await loadApi();
  } catch {
    return 'unknown';
  }
  return new Promise<FrameResult>((resolve) => {
    const el = document.createElement('div');
    host.replaceChildren(el);
    let player: { destroy(): void } | null = null;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let done = false;
    const end = (r: FrameResult) => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      try {
        player?.destroy();
      } catch {
        // already gone
      }
      host.replaceChildren();
      resolve(r);
    };
    timers.push(setTimeout(() => end('unknown'), TIMEOUT_MS));
    player = new YT.Player(el, {
      videoId: youtubeId,
      width: '160',
      height: '90',
      playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, origin: location.origin },
      events: {
        onReady: () => timers.push(setTimeout(() => end('ok'), QUIET_MS)),
        onStateChange: (e) => e.data === PLAYING && end('ok'),
        onError: (e) => end({ error: e.data }),
      },
    });
  });
}
