import { describe, expect, it } from 'vitest';
import {
  MAX_TITLE,
  fetchVideoTitle,
  oembedUrl,
  parseOEmbed,
  parseYouTube,
  thumbnailUrl,
} from './youtube';

const ID = 'aBcD3fGh_-9';
const ok = (input: string) => expect(parseYouTube(input), input).toEqual({ ok: true, id: ID });

describe('parseYouTube', () => {
  it('accepts a bare id', () => ok(ID));
  it('reads watch links, with and without www, m. and extra params', () => {
    ok(`https://www.youtube.com/watch?v=${ID}`);
    ok(`youtube.com/watch?v=${ID}&t=42s`);
    ok(`https://m.youtube.com/watch?feature=share&v=${ID}`);
    ok(`https://music.youtube.com/watch?v=${ID}`);
  });
  it('reads youtu.be, shorts, embed and live links', () => {
    ok(`https://youtu.be/${ID}`);
    ok(`https://youtu.be/${ID}?si=abc`);
    ok(`https://www.youtube.com/shorts/${ID}`);
    ok(`https://www.youtube.com/embed/${ID}`);
    ok(`https://www.youtube.com/live/${ID}?feature=share`);
  });
  it('reads a video inside a playlist link', () => {
    ok(`https://www.youtube.com/watch?v=${ID}&list=PLabcdefghijklmnopqrstuvwxyz012345&index=2`);
  });
  it('explains playlist-only links', () => {
    const r = parseYouTube('https://www.youtube.com/playlist?list=PLabcdefghijklmnop');
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toMatch(/playlist/);
  });
  it('rejects other sites, short ids and junk with a friendly message', () => {
    for (const bad of ['', 'hello', 'https://vimeo.com/123456', `https://youtube.com/watch?v=short`, 'https://youtu.be/']) {
      const r = parseYouTube(bad);
      expect(r.ok, bad).toBe(false);
      expect(!r.ok && r.error).toMatch(/YouTube link/);
    }
  });
  it('builds the thumbnail url', () => {
    expect(thumbnailUrl(ID)).toBe(`https://i.ytimg.com/vi/${ID}/mqdefault.jpg`);
  });
});

describe('oEmbed titles', () => {
  it('builds the oEmbed url for a watch link', () => {
    expect(oembedUrl(ID)).toBe(
      `https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D${ID}&format=json`,
    );
  });

  it('reads the title from a real-shaped response', () => {
    const body = {
      title: 'Big Buck Bunny 60fps 4K - Official Blender Foundation Short Film',
      author_name: 'Blender',
      type: 'video',
      provider_name: 'YouTube',
    };
    expect(parseOEmbed(body)).toBe(body.title);
  });

  it('tidies whitespace and caps long titles', () => {
    expect(parseOEmbed({ title: '  Peppa \n  Pig   ' })).toBe('Peppa Pig');
    const long = parseOEmbed({ title: 'a'.repeat(300) })!;
    expect(long).toHaveLength(MAX_TITLE);
    expect(long.endsWith('…')).toBe(true);
  });

  it('returns null when there is no usable title', () => {
    for (const bad of [null, undefined, 'text', 42, {}, { title: 7 }, { title: '   ' }]) {
      expect(parseOEmbed(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('fetches the title, and gives null on an error status, bad JSON or a network failure', async () => {
    const reply = (status: number, body: unknown) => async () =>
      new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
    expect(await fetchVideoTitle(ID, reply(200, { title: 'Bluey' }))).toBe('Bluey');
    expect(await fetchVideoTitle(ID, reply(401, 'Unauthorized'))).toBeNull();
    expect(await fetchVideoTitle(ID, reply(200, '<html>'))).toBeNull();
    expect(
      await fetchVideoTitle(ID, async () => {
        throw new TypeError('offline');
      }),
    ).toBeNull();
  });

  it('gives up after the timeout', async () => {
    const hang: typeof fetch = (_url, init) =>
      new Promise((_, reject) =>
        init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
      );
    expect(await fetchVideoTitle(ID, hang, 10)).toBeNull();
  });
});
