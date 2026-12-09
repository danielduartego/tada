/**
 * generateGameVoice and previewGameVoice on the Firestore emulator, with ElevenLabs and
 * Storage mocked (TASK-020). Run with `npm run test:functions`.
 */
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_FAMILY_SETTINGS,
  GAME_VOICE_KEYS,
  GAME_VOICE_LINES,
  familyDoc,
  gameVoiceAudioPath,
  gameVoiceDoc,
  kidDoc,
  kidNameAudioPath,
  memberDoc,
  type GameVoiceManifest,
  type Kid,
} from '@tada/shared';
import {
  NOT_SET_UP,
  SpeakError,
  apiKeyOrNull,
  generateGameVoice,
  previewGameVoice,
  withRetry,
  type GameVoiceCtx,
} from './gameVoice';
import type { Caller } from './handlers';

const FID = 'famVoiceGame';
const VOICE = 'EXAVITQu4vr4xnSDxMaL';
const parent: Caller = { uid: 'voiceParent', token: {} };
const outsider: Caller = { uid: 'nobody', token: {} };

let app: App;
let db: Firestore;
let spoken: { voiceId: string; text: string }[];
let stored: Map<string, Buffer>;
let ctx: GameVoiceCtx;

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return `${(e as { code?: string }).code}: ${(e as Error).message}`;
  }
  return 'resolved';
}

const manifest = async () =>
  (await db.doc(gameVoiceDoc(FID, VOICE)).get()).data() as GameVoiceManifest | undefined;

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with `npm run test:functions`.');
  app = initializeApp({ projectId: 'demo-tada' }, 'game-voice-test');
  db = getFirestore(app);
});

afterAll(() => app && deleteApp(app));

beforeEach(async () => {
  await fetch(
    `http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/demo-tada/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  await db.doc(familyDoc(FID)).set({
    name: 'Voice family',
    timezone: 'America/Vancouver',
    settings: { ...DEFAULT_FAMILY_SETTINGS, gameVoice: { voiceId: VOICE } },
  });
  await db.doc(memberDoc(FID, parent.uid)).set({ uid: parent.uid, role: 'owner' });
  await db
    .doc(kidDoc(FID, 'mila'))
    .set({ name: 'Mila', color: '#7650C4', buddy: 'arch', order: 0 });
  await db.doc(kidDoc(FID, 'noor')).set({
    name: 'Noor',
    color: '#0E8F8A',
    buddy: 'flower',
    order: 1,
    nameAudioUrl: 'https://firebasestorage.googleapis.com/v0/b/x/o/noor?alt=media',
    nameAudioBy: 'parent',
  });
  spoken = [];
  stored = new Map();
  ctx = {
    db,
    speak: async (voiceId, text) => {
      spoken.push({ voiceId, text });
      return Buffer.from(`mp3:${text}`);
    },
    store: async (path, data) => {
      stored.set(path, data);
      return `https://firebasestorage.googleapis.com/v0/b/demo/o/${encodeURIComponent(path)}?alt=media`;
    },
    batch: 40,
  };
});

describe('generateGameVoice', () => {
  it('makes every line in batches, then the names; a second run makes nothing', async () => {
    const total = GAME_VOICE_KEYS.length;
    const calls = [];
    for (let i = 0; i < 10; i++) {
      const r = await generateGameVoice(ctx, parent);
      calls.push(r);
      if (r.remaining === 0) break;
    }
    // 85 lines + Mila's name in batches of 40.
    expect(calls.map((c) => c.remaining)).toEqual([total + 1 - 40, total + 1 - 80, 0]);
    expect(calls.at(-1)).toMatchObject({ voiceId: VOICE, made: total, total });
    expect(spoken.every((s) => s.voiceId === VOICE)).toBe(true);
    const m = (await manifest())!;
    expect(m.status).toBe('ready');
    expect(Object.keys(m.lines).sort()).toEqual([...GAME_VOICE_KEYS].sort());
    expect(m.chars).toBe(spoken.reduce((n, s) => n + s.text.length, 0));
    expect(stored.get(gameVoiceAudioPath(FID, VOICE, 'say-again'))!.toString()).toBe(
      `mp3:${GAME_VOICE_LINES['say-again']}`,
    );
    // Mila's name in the voice; Noor keeps the parent's recording.
    expect(stored.has(kidNameAudioPath(FID, 'mila'))).toBe(true);
    const mila = (await db.doc(kidDoc(FID, 'mila')).get()).data() as Kid;
    expect(mila).toMatchObject({
      nameAudioBy: 'auto',
      nameAudioFor: 'Mila',
      nameAudioVoice: VOICE,
    });
    expect(spoken.some((s) => s.text === 'Noor')).toBe(false);

    spoken = [];
    expect(await generateGameVoice(ctx, parent)).toMatchObject({ remaining: 0, chars: 0 });
    expect(spoken).toEqual([]);
  });

  it('skips lines already made for that voice', async () => {
    const lines = Object.fromEntries(GAME_VOICE_KEYS.slice(2).map((k) => [k, `https://x/${k}`]));
    await db
      .doc(gameVoiceDoc(FID, VOICE))
      .set({ voiceId: VOICE, lines, total: 0, status: 'making', chars: 0 });
    const r = await generateGameVoice(ctx, parent);
    expect(spoken.map((s) => s.text)).toEqual([
      GAME_VOICE_LINES[GAME_VOICE_KEYS[0]!],
      GAME_VOICE_LINES[GAME_VOICE_KEYS[1]!],
      'Mila',
    ]);
    expect(r).toMatchObject({ remaining: 0, made: GAME_VOICE_KEYS.length });
  });

  it('without the secret: "Voice not set up yet", nothing written', async () => {
    expect(await code(generateGameVoice({ ...ctx, speak: null }, parent))).toBe(
      `failed-precondition: ${NOT_SET_UP}`,
    );
    expect(await manifest()).toBeUndefined();
    expect(apiKeyOrNull(undefined)).toBeNull();
    expect(apiKeyOrNull('unset')).toBeNull();
    expect(apiKeyOrNull('placeholder')).toBeNull();
    expect(apiKeyOrNull(' ')).toBeNull();
    expect(apiKeyOrNull(' sk_live ')).toBe('sk_live');
  });

  it('parents of the family only; a voice must be picked', async () => {
    expect(await code(generateGameVoice(ctx, undefined))).toMatch(/^unauthenticated/);
    expect(await code(generateGameVoice(ctx, outsider))).toMatch(/^permission-denied/);
    await db.doc(familyDoc(FID)).update({ 'settings.gameVoice': null });
    expect(await code(generateGameVoice(ctx, parent))).toMatch(
      /^failed-precondition: Pick a game voice/,
    );
  });

  it('a bad key or voice id becomes words for the parent, and the manifest says error', async () => {
    const bad: GameVoiceCtx = {
      ...ctx,
      speak: async () => {
        throw new SpeakError('ElevenLabs 404: voice_not_found', 404);
      },
    };
    expect(await code(generateGameVoice(bad, parent))).toMatch(
      /^invalid-argument: ElevenLabs didn't accept/,
    );
    expect((await manifest())!.status).toBe('error');
    const unauthorized: GameVoiceCtx = {
      ...ctx,
      speak: async () => {
        throw new SpeakError('ElevenLabs 401', 401);
      },
    };
    expect(await code(generateGameVoice(unauthorized, parent))).toBe(
      `failed-precondition: ${NOT_SET_UP}`,
    );
  });
});

describe('retries', () => {
  it('backs off on 429 and 5xx, not on 4xx', async () => {
    const waits: number[] = [];
    const wait = async (ms: number) => void waits.push(ms);
    let n = 0;
    expect(
      await withRetry(
        async () => {
          n++;
          if (n < 3) throw new SpeakError('busy', n === 1 ? 429 : 503);
          return 'ok';
        },
        4,
        500,
        wait,
      ),
    ).toBe('ok');
    expect(waits).toEqual([500, 1000]);
    let m = 0;
    await expect(
      withRetry(
        async () => {
          m++;
          throw new SpeakError('bad', 400);
        },
        4,
        500,
        wait,
      ),
    ).rejects.toThrow('bad');
    expect(m).toBe(1);
  });
});

describe('previewGameVoice', () => {
  it('returns a sample in the voice as base64, saves nothing', async () => {
    const r = await previewGameVoice(ctx, parent, { voiceId: VOICE });
    expect(Buffer.from(r.audio, 'base64').toString()).toBe(`mp3:${r.text}`);
    expect(stored.size).toBe(0);
    expect(await code(previewGameVoice(ctx, parent, { voiceId: 'x' }))).toMatch(
      /^invalid-argument/,
    );
    expect(await code(previewGameVoice({ ...ctx, speak: null }, parent, { voiceId: VOICE }))).toBe(
      `failed-precondition: ${NOT_SET_UP}`,
    );
  });
});
