/**
 * The YouTube IFrame Player API, loaded once on demand. Only the parts we use are typed.
 * `origin` is set to our own origin: embeds inside an Android WebView can refuse to play
 * without it (SPEC "Risks"). The APK loads the hosted https app, so this is
 * https://mytada-tv.web.app on the Firestick.
 */

export const YT_STATE = {
  unstarted: -1,
  ended: 0,
  playing: 1,
  paused: 2,
  buffering: 3,
  cued: 5,
} as const;

export interface YtPlayer {
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  loadVideoById(id: string, startSeconds?: number): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  getVolume(): number;
  isMuted(): boolean;
  unMute(): void;
  setVolume(v: number): void;
  destroy(): void;
}

interface YtEvent {
  target: YtPlayer;
  data: number;
}

export interface YtHandlers {
  onReady?: (p: YtPlayer) => void;
  onState?: (state: number, p: YtPlayer) => void;
  /** 2 bad id, 5 html5 error, 100 not found, 101/150 embedding not allowed, 152/153 no referrer. */
  onError?: (code: number) => void;
}

interface YtNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      width: string;
      height: string;
      host?: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady: (e: YtEvent) => void;
        onStateChange: (e: YtEvent) => void;
        onError: (e: YtEvent) => void;
      };
    },
  ) => YtPlayer;
}

declare global {
  interface Window {
    YT?: YtNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YtNamespace> | null = null;

export function loadYouTube(): Promise<YtNamespace> {
  if (!api) {
    api = new Promise((resolve, reject) => {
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
  }
  return api;
}

/** Kids' player: no controls, no related videos from other channels, no keyboard. */
export const PLAYER_VARS = {
  autoplay: 1,
  controls: 0,
  rel: 0,
  modestbranding: 1,
  playsinline: 1,
  disablekb: 1,
  fs: 0,
  iv_load_policy: 3,
} as const;

/** Replaces `el` with a player for `videoId`. */
export async function createPlayer(
  el: HTMLElement,
  videoId: string,
  h: YtHandlers,
): Promise<YtPlayer> {
  const YT = await loadYouTube();
  return new YT.Player(el, {
    videoId,
    width: '100%',
    height: '100%',
    playerVars: { ...PLAYER_VARS, origin: location.origin },
    events: {
      onReady: (e) => h.onReady?.(e.target),
      onStateChange: (e) => h.onState?.(e.data, e.target),
      onError: (e) => h.onError?.(e.data),
    },
  });
}
