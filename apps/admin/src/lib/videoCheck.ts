/**
 * Cartoons → Check videos (TASK-026). Each video is tried two ways:
 * 1. oEmbed (no key): 404/400 = gone, 401/403 = the owner doesn't allow embedding;
 * 2. a hidden, muted YouTube IFrame player: an onError code (2, 100, 101, 150) means the
 *    TV's player would refuse it too.
 * A video that fails either is flagged `tvError` (by 'check'); one that passes loses an
 * old flag; when a check can't tell (offline, timeout) nothing changes. The verdict and
 * the words are pure (videoCheck.test.ts); the IFrame part runs in the page.
 */
import type { Video, VideoError } from '@tada/shared';
import { oembedUrl } from './youtube';

export type OEmbedResult = 'ok' | 'gone' | 'noEmbed' | 'unknown';
/** The IFrame player: it can play, YouTube's error code, or no answer in time. */
export type FrameResult = 'ok' | 'unknown' | { error: number };

/** YouTube's codes for what oEmbed tells us. */
export const GONE_CODE = 100;
export const NO_EMBED_CODE = 101;
/** The video's own errors (as on the TV: stall.ts MARK_ERRORS). */
const VIDEO_ERRORS = [2, 100, 101, 150];

export async function oembedStatus(
  id: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 8000,
): Promise<OEmbedResult> {
  const abort = new AbortController();
  const t = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const r = await fetchFn(oembedUrl(id), { signal: abort.signal });
    if (r.ok) return 'ok';
    if (r.status === 404 || r.status === 400) return 'gone';
    if (r.status === 401 || r.status === 403) return 'noEmbed';
    return 'unknown';
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(t);
  }
}

export type Verdict = { kind: 'broken'; code: number } | { kind: 'ok' } | { kind: 'unknown' };

/** Broken when either check says so; fine when oEmbed is fine and the player didn't refuse. */
export function verdict(oembed: OEmbedResult, frame: FrameResult): Verdict {
  if (oembed === 'gone') return { kind: 'broken', code: GONE_CODE };
  if (oembed === 'noEmbed') return { kind: 'broken', code: NO_EMBED_CODE };
  if (typeof frame === 'object' && VIDEO_ERRORS.includes(frame.error))
    return { kind: 'broken', code: frame.error };
  if (oembed === 'ok' && frame === 'ok') return { kind: 'ok' };
  return { kind: 'unknown' };
}

/** The Firestore change for one video: flag it, clear an old flag, or nothing. */
export function checkChange(
  video: Pick<Video, 'tvError'>,
  v: Verdict,
): { set: { code: number } } | 'clear' | null {
  if (v.kind === 'broken') return video.tvError?.code === v.code ? null : { set: { code: v.code } };
  if (v.kind === 'ok' && video.tvError) return 'clear';
  return null;
}

/** The warning under a flagged video's title. */
export function videoWarning(e: VideoError | undefined): string | null {
  if (!e) return null;
  if (e.code === GONE_CODE || e.code === 2) return "Can't play on the TV: this video was removed.";
  if (e.code === NO_EMBED_CODE || e.code === 150)
    return "Can't play on the TV: its owner doesn't allow it outside YouTube.";
  return "Can't play on the TV.";
}

/** The line under the button after a check. */
export function checkSummary(results: Verdict[]): string {
  const broken = results.filter((r) => r.kind === 'broken').length;
  const unknown = results.filter((r) => r.kind === 'unknown').length;
  if (unknown === results.length) return "Couldn't check the videos. Try again later.";
  const parts = [
    broken === 0
      ? `All ${results.length - unknown} checked play on the TV.`
      : `${broken} can't play on the TV. The TV skips ${broken === 1 ? 'it' : 'them'}.`,
  ];
  if (unknown > 0) parts.push(`${unknown} couldn't be checked. Try again later.`);
  return parts.join(' ');
}
