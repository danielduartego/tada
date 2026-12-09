import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import {
  deleteObject,
  getBytes,
  ref,
  uploadBytes,
  uploadString,
  type FirebaseStorage,
} from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  deviceDoc,
  familyDoc,
  gameVoiceAudioPath,
  kidNameAudioPath,
  taskAudioPath,
  type TvClaims,
} from '@tada/shared';

let env: RulesTestEnvironment;

const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tada',
    // The Storage rules look up members and devices in Firestore (cross-service rules).
    firestore: { rules: read('../firestore/firestore.rules') },
    storage: { rules: read('./storage.rules') },
  });
});

afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearStorage();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, `${familyDoc('famA')}/members/parentA`), {
      uid: 'parentA',
      role: 'owner',
    });
    await setDoc(doc(db, `${familyDoc('famB')}/members/parentB`), {
      uid: 'parentB',
      role: 'owner',
    });
    await setDoc(doc(db, deviceDoc('tvA')), { familyId: 'famA', name: 'TV' });
    await setDoc(doc(db, deviceDoc('tvGone')), { familyId: null, name: 'Old TV' });
    await uploadString(ref(ctx.storage(), taskAudioPath('famA', 'teeth')), 'clip', 'raw', {
      contentType: 'audio/mp4',
    });
  });
});

const st = (ctx: { storage(): unknown }) => ctx.storage() as FirebaseStorage;
const parentA = () => st(env.authenticatedContext('parentA'));
const parentB = () => st(env.authenticatedContext('parentB'));
const tv = (deviceId: string) => {
  const claims: TvClaims = { role: 'tv', deviceId };
  return st(env.authenticatedContext(`tv:${deviceId}`, { ...claims }));
};
const clip = (bytes: number, contentType = 'audio/webm') =>
  [new Uint8Array(bytes), { contentType }] as const;

describe('task audio: families/{fid}/audio/{taskId}', () => {
  it('a parent uploads, replaces, reads and deletes their own family clip', async () => {
    const s = parentA();
    await assertSucceeds(uploadBytes(ref(s, taskAudioPath('famA', 'potty')), ...clip(2000)));
    await assertSucceeds(
      uploadBytes(ref(s, taskAudioPath('famA', 'potty')), ...clip(3000, 'audio/mp4')),
    );
    await assertSucceeds(getBytes(ref(s, taskAudioPath('famA', 'teeth'))));
    await assertSucceeds(deleteObject(ref(s, taskAudioPath('famA', 'teeth'))));
  });

  it('accepts exactly 1 MB and refuses more, empty files and non-audio', async () => {
    const r = ref(parentA(), taskAudioPath('famA', 'dress'));
    await assertSucceeds(uploadBytes(r, ...clip(1024 * 1024)));
    await assertFails(uploadBytes(r, ...clip(1024 * 1024 + 1)));
    await assertFails(uploadBytes(r, ...clip(0)));
    await assertFails(uploadBytes(r, ...clip(100, 'video/mp4')));
    await assertFails(uploadBytes(r, ...clip(100, 'text/plain')));
    await assertFails(uploadBytes(r, ...clip(100, 'image/png')));
  });

  it("another family's parent can't read, write or delete", async () => {
    const s = parentB();
    await assertFails(getBytes(ref(s, taskAudioPath('famA', 'teeth'))));
    await assertFails(uploadBytes(ref(s, taskAudioPath('famA', 'potty')), ...clip(100)));
    await assertFails(deleteObject(ref(s, taskAudioPath('famA', 'teeth'))));
  });

  it("the family's TV reads but never writes or deletes", async () => {
    const s = tv('tvA');
    await assertSucceeds(getBytes(ref(s, taskAudioPath('famA', 'teeth'))));
    await assertFails(uploadBytes(ref(s, taskAudioPath('famA', 'potty')), ...clip(100)));
    await assertFails(deleteObject(ref(s, taskAudioPath('famA', 'teeth'))));
  });

  it('an unlinked TV, a TV of another family, and signed-out users read nothing', async () => {
    await assertFails(getBytes(ref(tv('tvGone'), taskAudioPath('famA', 'teeth'))));
    await assertFails(getBytes(ref(tv('tvMissing'), taskAudioPath('famA', 'teeth'))));
    await assertFails(getBytes(ref(tv('tvA'), taskAudioPath('famB', 'teeth'))));
    const anon = st(env.unauthenticatedContext());
    await assertFails(getBytes(ref(anon, taskAudioPath('famA', 'teeth'))));
    await assertFails(uploadBytes(ref(anon, taskAudioPath('famA', 'potty')), ...clip(100)));
  });

  it('a TV-shaped token without a role is not a TV', async () => {
    const s = st(env.authenticatedContext('tv:tvA', { deviceId: 'tvA' }));
    await assertFails(getBytes(ref(s, taskAudioPath('famA', 'teeth'))));
  });
});

describe('everything else stays closed', () => {
  it('no one reads or writes other paths, parents included', async () => {
    for (const s of [parentA(), tv('tvA'), st(env.unauthenticatedContext())]) {
      await assertFails(uploadString(ref(s, 'anything.txt'), 'x'));
      await assertFails(uploadBytes(ref(s, 'families/famA/avatars/theo'), ...clip(100)));
      await assertFails(uploadBytes(ref(s, 'families/famA/audio/a/b'), ...clip(100)));
    }
  });
});

describe("kids' name clips: families/{fid}/audio/kids/{kidId}-name (TASK-018)", () => {
  const path = kidNameAudioPath('famA', 'mila');

  it('a parent records one over the automatic clip; the family TV reads it', async () => {
    await assertSucceeds(uploadBytes(ref(parentA(), path), ...clip(4000, 'audio/mpeg')));
    await assertSucceeds(uploadBytes(ref(parentA(), path), ...clip(3000, 'audio/webm')));
    await assertSucceeds(getBytes(ref(tv('tvA'), path)));
    await assertSucceeds(getBytes(ref(parentA(), path)));
    await assertSucceeds(deleteObject(ref(parentA(), path)));
  });

  it("other families, unlinked TVs and anyone signed out can't touch it", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadString(ref(ctx.storage(), path), 'mp3', 'raw', { contentType: 'audio/mpeg' });
    });
    await assertFails(getBytes(ref(parentB(), path)));
    await assertFails(uploadBytes(ref(parentB(), path), ...clip(100)));
    await assertFails(getBytes(ref(tv('tvGone'), path)));
    await assertFails(uploadBytes(ref(tv('tvA'), path), ...clip(100)));
    await assertFails(getBytes(ref(st(env.unauthenticatedContext()), path)));
    await assertFails(deleteObject(ref(parentB(), path)));
  });

  it('only audio up to 1 MB, only at a "<kidId>-name" file', async () => {
    await assertFails(uploadBytes(ref(parentA(), path), ...clip(1024 * 1024 + 1)));
    await assertFails(uploadBytes(ref(parentA(), path), ...clip(100, 'image/png')));
    await assertFails(uploadBytes(ref(parentA(), 'families/famA/audio/kids/mila'), ...clip(100)));
    await assertFails(
      uploadBytes(ref(parentA(), 'families/famA/audio/kids/a/b-name'), ...clip(100)),
    );
  });
});

describe('game voice lines: families/{fid}/audio/game/{voiceId}/{key}.mp3 (TASK-020)', () => {
  const path = gameVoiceAudioPath('famA', 'EXAVITQu4vr4xnSDxMaL', 'your-turn');

  it('the family reads them; only the functions write them', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await uploadString(ref(ctx.storage(), path), 'mp3', 'raw', { contentType: 'audio/mpeg' });
    });
    await assertSucceeds(getBytes(ref(tv('tvA'), path)));
    await assertSucceeds(getBytes(ref(parentA(), path)));
    await assertFails(getBytes(ref(parentB(), path)));
    await assertFails(getBytes(ref(tv('tvGone'), path)));
    await assertFails(uploadBytes(ref(parentA(), path), ...clip(100, 'audio/mpeg')));
    await assertFails(uploadBytes(ref(tv('tvA'), path), ...clip(100, 'audio/mpeg')));
    await assertFails(deleteObject(ref(parentA(), path)));
  });
});
