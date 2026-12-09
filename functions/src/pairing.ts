/**
 * Pure pairing helpers (no Firebase), unit-tested in pairing.test.ts.
 */
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { PAIRING_CODE_ALPHABET, PAIRING_CODE_LENGTH, PAIRING_CODE_TTL_MS } from '@tada/shared';

/** A fresh 6-character code from the unambiguous alphabet. */
export function generateCode(pick: (max: number) => number = randomInt): string {
  let code = '';
  for (let i = 0; i < PAIRING_CODE_LENGTH; i++) {
    code += PAIRING_CODE_ALPHABET[pick(PAIRING_CODE_ALPHABET.length)];
  }
  return code;
}

/**
 * What a parent typed, as a code id: upper case, spaces and dashes removed. Returns null
 * if it can't be a code, so we never build a Firestore path from junk.
 */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const code = input.toUpperCase().replace(/[\s-]/g, '');
  if (code.length !== PAIRING_CODE_LENGTH) return null;
  for (const c of code) if (!PAIRING_CODE_ALPHABET.includes(c)) return null;
  return code;
}

export const codeExpiry = (now: number): number => now + PAIRING_CODE_TTL_MS;

export const isExpired = (expiresAtMs: number, now: number): boolean => now >= expiresAtMs;

export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

/** Constant-time check of a secret against a stored SHA-256 hex hash. */
export function secretMatches(secret: string, storedHash: unknown): boolean {
  if (typeof storedHash !== 'string' || storedHash.length !== 64) return false;
  const a = Buffer.from(hashSecret(secret), 'hex');
  const b = Buffer.from(storedHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------- Input validation ----------

const DEVICE_ID = /^[A-Za-z0-9_-]{16,64}$/;
const DEVICE_SECRET = /^[0-9a-f]{32,128}$/;

export function isDeviceId(v: unknown): v is string {
  return typeof v === 'string' && DEVICE_ID.test(v);
}

export function isDeviceSecret(v: unknown): v is string {
  return typeof v === 'string' && DEVICE_SECRET.test(v);
}

/** Trimmed display name of 1..max characters, or null. */
export function cleanName(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim().replace(/\s+/g, ' ');
  return s.length >= 1 && s.length <= max ? s : null;
}

export function isTimeZone(v: unknown): v is string {
  if (typeof v !== 'string' || !v) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: v });
    return true;
  } catch {
    return false;
  }
}

/** Custom-token uid for a TV. */
export const tvUid = (deviceId: string) => `tv:${deviceId}`;
