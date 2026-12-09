/**
 * Integration tests for the callables on the Firestore + Auth emulators.
 * Run with `npm run test:functions` (wraps them in `firebase emulators:exec`).
 */
import { deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_FAMILY_SETTINGS,
  PAIRING_CODES,
  PAIRING_CODE_TTL_MS,
  deviceDoc,
  familyDoc,
  memberDoc,
  pairingCodeDoc,
} from '@tada/shared';
import * as h from './handlers';
import { hashSecret } from './pairing';

const PROJECT = 'demo-tada';
let app: App;
let db: Firestore;
let clock = Date.parse('2026-11-10T15:00:00Z');
let ctx: h.Ctx;

const TV = { deviceId: 'tv_0123456789abcdef', deviceSecret: '0123456789abcdef0123456789abcdef' }; // gitleaks:allow (made-up test secret)
const OTHER_SECRET = 'ffffffffffffffffffffffffffffffff';
const parentA: h.Caller = { uid: 'parentA', token: { email: 'a@example.com', name: 'Parent A' } };
const parentB: h.Caller = { uid: 'parentB', token: {} };

/** The HttpsError code a promise rejects with. */
async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    return (e as { code?: string }).code ?? String(e);
  }
  return 'resolved';
}

/** Claims of a custom token (the Auth emulator issues unsigned JWTs). */
function claimsOf(token: string): Record<string, unknown> {
  const payload = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString());
  return payload.claims as Record<string, unknown>;
}

beforeAll(() => {
  if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('Run with `npm run test:functions` (needs the Firestore and Auth emulators).');
  }
  app = initializeApp({ projectId: PROJECT }, 'handlers-test');
  db = getFirestore(app);
  ctx = { db, auth: getAuth(app), now: () => clock };
});

afterAll(() => app && deleteApp(app));

beforeEach(async () => {
  clock = Date.parse('2026-11-10T15:00:00Z');
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  await fetch(`http://${host}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, {
    method: 'DELETE',
  });
  // Two families, each with one parent.
  for (const [fid, uid] of [
    ['famA', 'parentA'],
    ['famB', 'parentB'],
  ] as const) {
    await db.doc(familyDoc(fid)).set({ name: fid, timezone: 'America/Vancouver' });
    await db.doc(memberDoc(fid, uid)).set({ uid, role: 'owner' });
  }
});

const codesFor = async (deviceId: string) =>
  (await db.collection(PAIRING_CODES).where('deviceId', '==', deviceId).get()).docs;

describe('createPairingCode', () => {
  it('writes a 6-character code that expires in 10 minutes, with only the secret hash', async () => {
    const res = await h.createPairingCode(ctx, TV);
    expect(res.code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(res.expiresAt).toBe(clock + PAIRING_CODE_TTL_MS);

    const stored = (await db.doc(pairingCodeDoc(res.code)).get()).data()!;
    expect(stored.deviceId).toBe(TV.deviceId);
    expect(stored.secretHash).toBe(hashSecret(TV.deviceSecret));
    expect(JSON.stringify(stored)).not.toContain(TV.deviceSecret);
    expect((stored.expiresAt as Timestamp).toMillis()).toBe(res.expiresAt);
  });

  it('keeps at most one live code per device', async () => {
    const first = await h.createPairingCode(ctx, TV);
    const second = await h.createPairingCode(ctx, TV);
    const codes = await codesFor(TV.deviceId);
    expect(codes.map((d) => d.id)).toEqual([second.code]);
    expect((await db.doc(pairingCodeDoc(first.code)).get()).exists).toBe(
      first.code === second.code,
    );
  });

  it('rejects bad credentials', async () => {
    expect(await code(h.createPairingCode(ctx, { deviceId: 'x', deviceSecret: 'y' }))).toBe(
      'invalid-argument',
    );
    expect(await code(h.createPairingCode(ctx, null))).toBe('invalid-argument');
  });

  it('will not hand a known device id to a different secret', async () => {
    await db.doc(deviceDoc(TV.deviceId)).set({
      familyId: null,
      name: 'TV',
      secretHash: hashSecret(TV.deviceSecret),
    });
    expect(await code(h.createPairingCode(ctx, { ...TV, deviceSecret: OTHER_SECRET }))).toBe(
      'permission-denied',
    );
    // The real TV (unlinked earlier) can pair again with its own secret.
    await expect(h.createPairingCode(ctx, TV)).resolves.toHaveProperty('code');
  });

  it('refuses a TV that is already linked', async () => {
    await db.doc(deviceDoc(TV.deviceId)).set({
      familyId: 'famA',
      name: 'TV',
      secretHash: hashSecret(TV.deviceSecret),
    });
    expect(await code(h.createPairingCode(ctx, TV))).toBe('failed-precondition');
  });
});

describe('claimPairingCode', () => {
  it('links the TV to the parent family and deletes the code', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    clock += 60_000;
    const res = await h.claimPairingCode(ctx, parentA, { code: c.toLowerCase(), name: ' Den TV ' });
    expect(res).toEqual({ deviceId: TV.deviceId, name: 'Den TV' });

    const device = (await db.doc(deviceDoc(TV.deviceId)).get()).data()!;
    expect(device.familyId).toBe('famA');
    expect(device.name).toBe('Den TV');
    expect(device.secretHash).toBe(hashSecret(TV.deviceSecret));
    expect((device.pairedAt as Timestamp).toMillis()).toBe(clock);
    expect((await db.doc(pairingCodeDoc(c)).get()).exists).toBe(false);
  });

  it('defaults the name to "Living room TV"', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    expect((await h.claimPairingCode(ctx, parentA, { code: c })).name).toBe('Living room TV');
  });

  it('says "Code not found or expired" for a wrong or expired code', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    const wrong = c === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA';
    await expect(h.claimPairingCode(ctx, parentA, { code: wrong })).rejects.toThrow(h.NOT_FOUND);
    await expect(h.claimPairingCode(ctx, parentA, { code: 'junk/' })).rejects.toThrow(h.NOT_FOUND);

    clock += PAIRING_CODE_TTL_MS;
    expect(await code(h.claimPairingCode(ctx, parentA, { code: c }))).toBe('not-found');
    expect((await db.doc(deviceDoc(TV.deviceId)).get()).exists).toBe(false);
  });

  it('needs a signed-in parent with a family', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    expect(await code(h.claimPairingCode(ctx, undefined, { code: c }))).toBe('unauthenticated');
    const loner: h.Caller = { uid: 'nobody', token: {} };
    expect(await code(h.claimPairingCode(ctx, loner, { code: c }))).toBe('permission-denied');
  });

  it('denies claiming a TV linked to another family', async () => {
    await db.doc(deviceDoc(TV.deviceId)).set({
      familyId: 'famA',
      name: 'TV',
      secretHash: hashSecret(TV.deviceSecret),
    });
    // A code for that device (e.g. left over from a race); family B must not take the TV.
    await db.doc(pairingCodeDoc('ZZZ999')).set({
      deviceId: TV.deviceId,
      secretHash: hashSecret(TV.deviceSecret),
      expiresAt: Timestamp.fromMillis(clock + 60_000),
    });
    expect(await code(h.claimPairingCode(ctx, parentB, { code: 'ZZZ999' }))).toBe(
      'permission-denied',
    );
    expect((await db.doc(deviceDoc(TV.deviceId)).get()).get('familyId')).toBe('famA');
  });
});

describe('tvSession', () => {
  it('is pending until claimed', async () => {
    expect(await h.tvSession(ctx, TV)).toEqual({ status: 'pending' });
    await h.createPairingCode(ctx, TV);
    expect(await h.tvSession(ctx, TV)).toEqual({ status: 'pending' });
  });

  it('returns a tv token with the claims the rules expect, and updates lastSeenAt', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    await h.claimPairingCode(ctx, parentA, { code: c });
    clock += 5_000;

    const res = await h.tvSession(ctx, TV);
    expect(res.status).toBe('linked');
    if (res.status !== 'linked') return;
    expect(res.familyId).toBe('famA');
    expect(claimsOf(res.token)).toEqual({ role: 'tv', deviceId: TV.deviceId, familyId: 'famA' });
    const payload = JSON.parse(Buffer.from(res.token.split('.')[1]!, 'base64url').toString());
    expect(payload.uid).toBe(`tv:${TV.deviceId}`);

    const seen = (await db.doc(deviceDoc(TV.deviceId)).get()).get('lastSeenAt') as Timestamp;
    expect(seen.toMillis()).toBe(clock);
  });

  it('gives nothing for a wrong secret', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    await h.claimPairingCode(ctx, parentA, { code: c });
    expect(await h.tvSession(ctx, { ...TV, deviceSecret: OTHER_SECRET })).toEqual({
      status: 'pending',
    });
    expect((await db.doc(deviceDoc(TV.deviceId)).get()).get('lastSeenAt')).toBeUndefined();
  });

  it('is pending again once unlinked', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    await h.claimPairingCode(ctx, parentA, { code: c });
    await db.doc(deviceDoc(TV.deviceId)).update({ familyId: null });
    expect(await h.tvSession(ctx, TV)).toEqual({ status: 'pending' });
  });
});

describe('createFamily', () => {
  it('creates the family with spec defaults and the caller as owner', async () => {
    const newbie: h.Caller = { uid: 'newbie', token: { email: 'n@example.com', name: 'New' } };
    const { familyId } = await h.createFamily(ctx, newbie, {
      name: ' The Parkers ',
      timezone: 'America/Vancouver',
    });
    const family = (await db.doc(familyDoc(familyId)).get()).data();
    expect(family).toEqual({
      name: 'The Parkers',
      timezone: 'America/Vancouver',
      location: null,
      settings: DEFAULT_FAMILY_SETTINGS,
    });
    const member = (await db.doc(memberDoc(familyId, 'newbie')).get()).data();
    expect(member).toEqual({
      uid: 'newbie',
      role: 'owner',
      email: 'n@example.com',
      displayName: 'New',
    });
    expect(await h.familyOf(db, 'newbie')).toBe(familyId);
  });

  it('refuses a user who already has a family', async () => {
    expect(await code(h.createFamily(ctx, parentA, { name: 'x', timezone: 'UTC' }))).toBe(
      'already-exists',
    );
  });

  it('validates input and needs sign-in', async () => {
    const u: h.Caller = { uid: 'u', token: {} };
    expect(await code(h.createFamily(ctx, undefined, { name: 'x', timezone: 'UTC' }))).toBe(
      'unauthenticated',
    );
    expect(await code(h.createFamily(ctx, u, { name: '', timezone: 'UTC' }))).toBe(
      'invalid-argument',
    );
    expect(await code(h.createFamily(ctx, u, { name: 'x', timezone: 'Nope/Nope' }))).toBe(
      'invalid-argument',
    );
    const tv: h.Caller = { uid: 'tv:x', token: { role: 'tv' } };
    expect(await code(h.createFamily(ctx, tv, { name: 'x', timezone: 'UTC' }))).toBe(
      'permission-denied',
    );
  });
});

describe('unlinkDevice', () => {
  it('lets a TV unpair itself, and nobody else', async () => {
    const { code: c } = await h.createPairingCode(ctx, TV);
    await h.claimPairingCode(ctx, parentA, { code: c });

    expect(await code(h.unlinkDevice(ctx, undefined))).toBe('permission-denied');
    expect(await code(h.unlinkDevice(ctx, parentA))).toBe('permission-denied');

    const tv: h.Caller = { uid: `tv:${TV.deviceId}`, token: { role: 'tv', deviceId: TV.deviceId } };
    await expect(h.unlinkDevice(ctx, tv)).resolves.toEqual({ ok: true });
    expect((await db.doc(deviceDoc(TV.deviceId)).get()).get('familyId')).toBeNull();
    expect(await h.tvSession(ctx, TV)).toEqual({ status: 'pending' });
  });
});
