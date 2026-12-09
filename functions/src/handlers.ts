/**
 * Logic behind each callable, separate from the onCall wrappers in index.ts so the
 * emulator tests can call it with a Firestore/Auth pair and a fake clock.
 * Inputs arrive from the client untrusted, so every handler takes `unknown`.
 */
import type { Auth } from 'firebase-admin/auth';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import {
  DEFAULT_FAMILY_SETTINGS,
  DEFAULT_TV_NAME,
  FAMILIES,
  FAMILY_COLLECTIONS,
  PAIRING_CODES,
  deviceDoc,
  familyDoc,
  memberDoc,
  pairingCodeDoc,
  type ClaimPairingCodeResponse,
  type CreateFamilyResponse,
  type CreatePairingCodeResponse,
  type Device,
  type Family,
  type Member,
  type PairingCode,
  type TvClaims,
  type TvSessionResponse,
  type UnlinkDeviceResponse,
} from '@tada/shared';
import {
  cleanName,
  codeExpiry,
  generateCode,
  hashSecret,
  isDeviceId,
  isDeviceSecret,
  isExpired,
  isTimeZone,
  normalizeCode,
  secretMatches,
  tvUid,
} from './pairing';

export interface Ctx {
  db: Firestore;
  auth: Auth;
  now: () => number;
}

/** The signed-in caller, as onCall's request.auth gives it. */
export interface Caller {
  uid: string;
  token: Record<string, unknown>;
}

export const NOT_FOUND = 'Code not found or expired';
const MAX_CODE_ATTEMPTS = 8;

type Rec = Record<string, unknown>;
const asRec = (v: unknown): Rec => (v && typeof v === 'object' ? (v as Rec) : {});

function credentials(data: unknown): { deviceId: string; deviceSecret: string } {
  const { deviceId, deviceSecret } = asRec(data);
  if (!isDeviceId(deviceId) || !isDeviceSecret(deviceSecret)) {
    throw new HttpsError('invalid-argument', 'Bad device credentials.');
  }
  return { deviceId, deviceSecret };
}

const millis = (t: unknown): number =>
  t instanceof Timestamp ? t.toMillis() : typeof t === 'number' ? t : 0;

/** The family a user is a parent of (one family per account), or null. */
export async function familyOf(db: Firestore, uid: string): Promise<string | null> {
  const snap = await db
    .collectionGroup(FAMILY_COLLECTIONS.members)
    .where('uid', '==', uid)
    .limit(1)
    .get();
  const family = snap.docs[0]?.ref.parent.parent;
  return family && family.parent.id === FAMILIES ? family.id : null;
}

// ---------- createPairingCode (no auth; the TV proves itself with its secret later) ----------

export async function createPairingCode(
  ctx: Ctx,
  data: unknown,
): Promise<CreatePairingCodeResponse> {
  const { deviceId, deviceSecret } = credentials(data);
  const { db } = ctx;
  const now = ctx.now();
  const expiresAt = codeExpiry(now);
  const secretHash = hashSecret(deviceSecret);

  const code = await db.runTransaction(async (tx) => {
    const device = await tx.get(db.doc(deviceDoc(deviceId)));
    if (device.exists) {
      const d = device.data() as Partial<Device>;
      // Someone else's device id: never let a new secret take it over.
      if (!secretMatches(deviceSecret, d.secretHash)) {
        throw new HttpsError('permission-denied', 'This device ID belongs to another TV.');
      }
      if (typeof d.familyId === 'string') {
        throw new HttpsError('failed-precondition', 'This TV is already linked.');
      }
    }

    // At most one live code per device: the old ones go.
    const old = await tx.get(db.collection(PAIRING_CODES).where('deviceId', '==', deviceId));

    let free: string | null = null;
    for (let i = 0; i < MAX_CODE_ATTEMPTS && !free; i++) {
      const candidate = generateCode();
      const taken = await tx.get(db.doc(pairingCodeDoc(candidate)));
      const live = taken.exists && !isExpired(millis(taken.get('expiresAt')), now);
      if (!live) free = candidate;
    }
    if (!free) throw new HttpsError('resource-exhausted', 'No free pairing code. Try again.');

    for (const doc of old.docs) if (doc.id !== free) tx.delete(doc.ref);
    const record: PairingCode = {
      deviceId,
      secretHash,
      expiresAt: Timestamp.fromMillis(expiresAt),
    };
    tx.set(db.doc(pairingCodeDoc(free)), record);
    return free;
  });

  return { code, expiresAt };
}

// ---------- claimPairingCode (signed-in parent) ----------

export async function claimPairingCode(
  ctx: Ctx,
  caller: Caller | undefined,
  data: unknown,
): Promise<ClaimPairingCodeResponse> {
  if (!caller) throw new HttpsError('unauthenticated', 'Sign in first.');
  const input = asRec(data);
  const code = normalizeCode(input.code);
  if (!code) throw new HttpsError('not-found', NOT_FOUND);
  const name = cleanName(input.name ?? DEFAULT_TV_NAME, 40);
  if (!name) throw new HttpsError('invalid-argument', 'Give the TV a name (up to 40 characters).');

  const { db } = ctx;
  const familyId = await familyOf(db, caller.uid);
  if (!familyId) throw new HttpsError('permission-denied', 'Create your family first.');
  const now = ctx.now();

  const deviceId = await db.runTransaction(async (tx) => {
    const codeRef = db.doc(pairingCodeDoc(code));
    const snap = await tx.get(codeRef);
    if (!snap.exists) throw new HttpsError('not-found', NOT_FOUND);
    const pc = snap.data() as PairingCode;
    if (isExpired(millis(pc.expiresAt), now) || !isDeviceId(pc.deviceId)) {
      throw new HttpsError('not-found', NOT_FOUND);
    }

    const deviceRef = db.doc(deviceDoc(pc.deviceId));
    const device = await tx.get(deviceRef);
    const linkedTo = device.exists ? device.get('familyId') : null;
    if (typeof linkedTo === 'string' && linkedTo !== familyId) {
      throw new HttpsError('permission-denied', 'This TV is linked to another family.');
    }

    tx.set(
      deviceRef,
      {
        familyId,
        name,
        pairedAt: Timestamp.fromMillis(now),
        secretHash: pc.secretHash,
      } satisfies Device,
      { merge: true },
    );
    tx.delete(codeRef);
    return pc.deviceId;
  });

  return { deviceId, name };
}

// ---------- tvSession (no auth; device credentials) ----------

export async function tvSession(ctx: Ctx, data: unknown): Promise<TvSessionResponse> {
  const { deviceId, deviceSecret } = credentials(data);
  const ref = ctx.db.doc(deviceDoc(deviceId));
  const snap = await ref.get();
  const d = (snap.data() ?? {}) as Partial<Device>;
  if (
    !snap.exists ||
    typeof d.familyId !== 'string' ||
    !secretMatches(deviceSecret, d.secretHash)
  ) {
    return { status: 'pending' };
  }

  const claims: TvClaims = { role: 'tv', deviceId, familyId: d.familyId };
  const token = await ctx.auth.createCustomToken(tvUid(deviceId), { ...claims });
  await ref.update({ lastSeenAt: Timestamp.fromMillis(ctx.now()) });
  return { status: 'linked', token, familyId: d.familyId };
}

// ---------- createFamily (signed-in user with no family) ----------

export async function createFamily(
  ctx: Ctx,
  caller: Caller | undefined,
  data: unknown,
): Promise<CreateFamilyResponse> {
  if (!caller) throw new HttpsError('unauthenticated', 'Sign in first.');
  if (caller.token.role === 'tv') throw new HttpsError('permission-denied', 'Not for TVs.');
  const input = asRec(data);
  const name = cleanName(input.name, 60);
  if (!name)
    throw new HttpsError('invalid-argument', 'Give your family a name (up to 60 characters).');
  if (!isTimeZone(input.timezone)) throw new HttpsError('invalid-argument', 'Pick a timezone.');
  const timezone = input.timezone;

  const { db } = ctx;
  const familyId = db.collection(FAMILIES).doc().id;

  await db.runTransaction(async (tx) => {
    const mine = await tx.get(
      db.collectionGroup(FAMILY_COLLECTIONS.members).where('uid', '==', caller.uid).limit(1),
    );
    if (!mine.empty) throw new HttpsError('already-exists', 'You already have a family.');

    const family: Family = { name, timezone, location: null, settings: DEFAULT_FAMILY_SETTINGS };
    const member: Member = { uid: caller.uid, role: 'owner' };
    if (typeof caller.token.email === 'string') member.email = caller.token.email;
    if (typeof caller.token.name === 'string') member.displayName = caller.token.name;

    tx.create(db.doc(familyDoc(familyId)), family);
    tx.create(db.doc(memberDoc(familyId, caller.uid)), member);
  });

  return { familyId };
}

// ---------- unlinkDevice (the TV unpairing itself from Parent mode) ----------

export async function unlinkDevice(
  ctx: Ctx,
  caller: Caller | undefined,
): Promise<UnlinkDeviceResponse> {
  const deviceId = caller?.token.deviceId;
  if (!caller || caller.token.role !== 'tv' || !isDeviceId(deviceId)) {
    throw new HttpsError('permission-denied', 'Only a paired TV can unpair itself.');
  }
  const ref = ctx.db.doc(deviceDoc(deviceId));
  const snap = await ref.get();
  if (snap.exists) await ref.update({ familyId: null });
  return { ok: true };
}
