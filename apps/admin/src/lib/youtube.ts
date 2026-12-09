/** YouTube video ids: 11 characters of [A-Za-z0-9_-] (also enforced in firestore.rules). */
export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export type ParsedVideo = { ok: true; id: string } | { ok: false; error: string };

const BAD = "That doesn't look like a YouTube link. Paste a link like youtube.com/watch?v=… or youtu.be/…";

/**
 * The video id from a pasted YouTube link or a bare id. Handles youtube.com/watch?v=,
 * m./music. hosts, youtu.be/, /shorts/, /embed/, /live/ and watch links inside a playlist.
 * A playlist-only link has no video id, so it asks for a video link instead.
 */
export function parseYouTube(input: string): ParsedVideo {
  const text = input.trim();
  if (YOUTUBE_ID.test(text)) return { ok: true, id: text };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return { ok: false, error: BAD };
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const [, first, second] = url.pathname.split('/');
    if (first === 'watch') id = url.searchParams.get('v');
    else if (first && ['shorts', 'embed', 'live', 'v'].includes(first)) id = second ?? null;
    else if (first === 'playlist' && url.searchParams.get('list')) {
      return {
        ok: false,
        error: 'That is a whole playlist. Open one video from it and paste that link instead.',
      };
    }
  } else {
    return { ok: false, error: BAD };
  }
  return id && YOUTUBE_ID.test(id) ? { ok: true, id } : { ok: false, error: BAD };
}

export const thumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;

/** Longest title we keep from oEmbed (the field stays editable). */
export const MAX_TITLE = 100;

/** YouTube's oEmbed endpoint for a video id: no API key, and it allows cross-origin reads. */
export const oembedUrl = (id: string) =>
  `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;

/** The title from an oEmbed JSON body, trimmed and capped, or null when there isn't one. */
export function parseOEmbed(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const title = (body as { title?: unknown }).title;
  if (typeof title !== 'string') return null;
  const clean = title.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  return clean.length > MAX_TITLE ? `${clean.slice(0, MAX_TITLE - 1).trimEnd()}…` : clean;
}

/**
 * The video's title via oEmbed, or null on any failure (offline, private, removed or
 * not embeddable, timeout). Never throws.
 */
export async function fetchVideoTitle(
  id: string,
  fetchFn: typeof fetch = fetch,
  timeoutMs = 5000,
): Promise<string | null> {
  const abort = new AbortController();
  const t = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const r = await fetchFn(oembedUrl(id), { signal: abort.signal });
    return r.ok ? parseOEmbed(await r.json()) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
