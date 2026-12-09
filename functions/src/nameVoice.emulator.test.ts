/**
 * The kidNameVoice trigger's logic on the Firestore emulator, with Text-to-Speech and
 * Storage faked (TASK-018). Run with `npm run test:functions`.
 */
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NAME_AUDIO_TYPE, kidDoc, kidNameAudioPath, type Kid } from '@tada/shared';
import { kidNameVoice, type VoiceCtx } from './nameVoice';

let app: App;
let db: Firestore;
let ctx: VoiceCtx;
let spoken: string[];
let stored: Map<string, { data: Buffer; type: string }>;
let version = 0;

const FID = 'famVoice';
const read = async (kidId: string) => (await db.doc(kidDoc(FID, kidId)).get()).data() as Kid;

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run with `npm run test:functions`.');
  app = initializeApp({ projectId: 'demo-tada' }, 'name-voice-test');
  db = getFirestore(app);
});

afterAll(() => app && deleteApp(app));

beforeEach(() => {
  spoken = [];
  stored = new Map();
  ctx = {
    db,
    speak: async (text) => {
      spoken.push(text);
      return Buffer.from(`mp3:${text}`);
    },
    store: async (path, data, type) => {
      stored.set(path, { data, type });
      version += 1;
      return `https://firebasestorage.googleapis.com/v0/b/demo/o/${encodeURIComponent(path)}?alt=media&token=${version}`;
    },
    remove: async (path) => {
      stored.delete(path);
    },
  };
});

describe('kidNameVoice', () => {
  it('a new kid gets their name clip, and the kid doc its URL', async () => {
    const kid = { name: 'Mila', color: '#7650C4', buddy: 'arch' as const, order: 0 };
    await db.doc(kidDoc(FID, 'mila')).set(kid);
    expect(await kidNameVoice(ctx, FID, 'mila', null, kid)).toEqual({
      kind: 'make',
      name: 'Mila',
    });
    expect(spoken).toEqual(['Mila']);
    const file = stored.get(kidNameAudioPath(FID, 'mila'))!;
    expect(file.type).toBe(NAME_AUDIO_TYPE);
    expect(file.data.toString()).toBe('mp3:Mila');
    const after = await read('mila');
    expect(after).toMatchObject({ nameAudioBy: 'auto', nameAudioFor: 'Mila' });
    expect(after.nameAudioUrl).toMatch(/^https:\/\/firebasestorage\.googleapis\.com\//);
    // Its own write fires the trigger again: nothing to do.
    expect(await kidNameVoice(ctx, FID, 'mila', kid, after)).toEqual({ kind: 'none' });
    expect(spoken).toEqual(['Mila']);
  });

  it('a rename makes a new clip', async () => {
    const before = await read('mila');
    await db.doc(kidDoc(FID, 'mila')).update({ name: 'Mimi' });
    const after = await read('mila');
    expect(await kidNameVoice(ctx, FID, 'mila', before, after)).toMatchObject({ kind: 'make' });
    expect(await read('mila')).toMatchObject({ nameAudioFor: 'Mimi' });
    expect((await read('mila')).nameAudioUrl).not.toBe(before.nameAudioUrl);
  });

  it("a parent's recording is never replaced", async () => {
    const mine = 'https://firebasestorage.googleapis.com/v0/b/demo/o/mine?alt=media&token=p';
    await db.doc(kidDoc(FID, 'mila')).update({ nameAudioUrl: mine, nameAudioBy: 'parent' });
    const before = await read('mila');
    await db.doc(kidDoc(FID, 'mila')).update({ name: 'Camila' });
    expect(await kidNameVoice(ctx, FID, 'mila', before, await read('mila'))).toEqual({
      kind: 'none',
    });
    expect(spoken).toEqual([]);
    expect((await read('mila')).nameAudioUrl).toBe(mine);
  });

  it("doesn't write over a recording made while the clip was being made", async () => {
    const kid = { name: 'Noor', color: '#0E8F8A', buddy: 'flower' as const, order: 1 };
    await db.doc(kidDoc(FID, 'noor')).set(kid);
    const mine = 'https://firebasestorage.googleapis.com/v0/b/demo/o/noor?alt=media&token=p';
    const slow: VoiceCtx = {
      ...ctx,
      speak: async (text) => {
        // The parent records meanwhile.
        await db.doc(kidDoc(FID, 'noor')).update({ nameAudioUrl: mine, nameAudioBy: 'parent' });
        return ctx.speak(text);
      },
    };
    expect(await kidNameVoice(slow, FID, 'noor', null, kid)).toEqual({ kind: 'none' });
    expect((await read('noor')).nameAudioUrl).toBe(mine);
  });

  it("a deleted kid's clip is removed", async () => {
    const path = kidNameAudioPath(FID, 'gone');
    stored.set(path, { data: Buffer.from('x'), type: NAME_AUDIO_TYPE });
    expect(await kidNameVoice(ctx, FID, 'gone', { name: 'Gone' }, null)).toEqual({
      kind: 'remove',
    });
    expect(stored.has(path)).toBe(false);
  });
});
