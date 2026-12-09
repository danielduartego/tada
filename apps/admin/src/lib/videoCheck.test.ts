import { describe, expect, it } from 'vitest';
import {
  checkChange,
  checkSummary,
  oembedStatus,
  verdict,
  videoWarning,
  type Verdict,
} from './videoCheck';

const at = { seconds: 0, nanoseconds: 0, toMillis: () => 0 };
const respond = (status: number) => (async () => new Response('{}', { status })) as typeof fetch;

describe('Check videos (TASK-026)', () => {
  it('reads oEmbed: fine, removed, not embeddable, or no answer', async () => {
    expect(await oembedStatus('AAAAAAAAAAA', respond(200))).toBe('ok');
    expect(await oembedStatus('AAAAAAAAAAA', respond(404))).toBe('gone');
    expect(await oembedStatus('AAAAAAAAAAA', respond(400))).toBe('gone');
    expect(await oembedStatus('AAAAAAAAAAA', respond(401))).toBe('noEmbed');
    expect(await oembedStatus('AAAAAAAAAAA', respond(403))).toBe('noEmbed');
    expect(await oembedStatus('AAAAAAAAAAA', respond(500))).toBe('unknown');
    const offline = (async () => {
      throw new TypeError('offline');
    }) as typeof fetch;
    expect(await oembedStatus('AAAAAAAAAAA', offline)).toBe('unknown');
  });

  it('broken when either check says so; fine only when both are', () => {
    expect(verdict('gone', 'ok')).toEqual({ kind: 'broken', code: 100 });
    expect(verdict('noEmbed', 'unknown')).toEqual({ kind: 'broken', code: 101 });
    expect(verdict('ok', { error: 150 })).toEqual({ kind: 'broken', code: 150 });
    expect(verdict('ok', 'ok')).toEqual({ kind: 'ok' });
    // Can't tell: the page's own error, a passing error, or no answer.
    expect(verdict('ok', { error: 153 })).toEqual({ kind: 'unknown' });
    expect(verdict('ok', { error: 5 })).toEqual({ kind: 'unknown' });
    expect(verdict('ok', 'unknown')).toEqual({ kind: 'unknown' });
    expect(verdict('unknown', 'ok')).toEqual({ kind: 'unknown' });
  });

  it('flags, clears an old flag, or leaves the video alone', () => {
    const broken: Verdict = { kind: 'broken', code: 150 };
    expect(checkChange({}, broken)).toEqual({ set: { code: 150 } });
    expect(checkChange({ tvError: { code: 150, at } }, broken)).toBeNull();
    expect(checkChange({ tvError: { code: 101, at } }, broken)).toEqual({ set: { code: 150 } });
    expect(checkChange({ tvError: { code: 150, at } }, { kind: 'ok' })).toBe('clear');
    expect(checkChange({}, { kind: 'ok' })).toBeNull();
    expect(checkChange({ tvError: { code: 150, at } }, { kind: 'unknown' })).toBeNull();
  });

  it('says why a video is flagged, and how the check went', () => {
    expect(videoWarning(undefined)).toBeNull();
    expect(videoWarning({ code: 100, at })).toBe("Can't play on the TV: this video was removed.");
    expect(videoWarning({ code: 150, at, by: 'tv' })).toBe(
      "Can't play on the TV: its owner doesn't allow it outside YouTube.",
    );
    expect(videoWarning({ code: 5, at })).toBe("Can't play on the TV.");
    const ok: Verdict = { kind: 'ok' };
    const bad: Verdict = { kind: 'broken', code: 101 };
    const unk: Verdict = { kind: 'unknown' };
    expect(checkSummary([ok, ok])).toBe('All 2 checked play on the TV.');
    expect(checkSummary([ok, bad])).toBe("1 can't play on the TV. The TV skips it.");
    expect(checkSummary([bad, bad, unk])).toBe(
      "2 can't play on the TV. The TV skips them. 1 couldn't be checked. Try again later.",
    );
    expect(checkSummary([unk])).toBe("Couldn't check the videos. Try again later.");
  });
});
