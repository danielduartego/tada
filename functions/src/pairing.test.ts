import { describe, expect, it } from 'vitest';
import { PAIRING_CODE_ALPHABET, PAIRING_CODE_TTL_MS } from '@tada/shared';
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
} from './pairing';

describe('pairing code alphabet', () => {
  it('has no ambiguous characters', () => {
    for (const c of '0O1IL') expect(PAIRING_CODE_ALPHABET).not.toContain(c);
    expect(new Set(PAIRING_CODE_ALPHABET).size).toBe(PAIRING_CODE_ALPHABET.length);
  });

  it('generates 6 characters from the alphabet', () => {
    for (let i = 0; i < 500; i++) {
      const code = generateCode();
      expect(code).toMatch(new RegExp(`^[${PAIRING_CODE_ALPHABET}]{6}$`));
    }
  });

  it('can produce every character', () => {
    let n = 0;
    const code = generateCode(() => n++);
    expect(code).toBe(PAIRING_CODE_ALPHABET.slice(0, 6));
    const last = generateCode((max) => max - 1);
    expect(last).toBe(PAIRING_CODE_ALPHABET.at(-1)!.repeat(6));
  });
});

describe('normalizeCode', () => {
  it('accepts what a parent might type', () => {
    expect(normalizeCode('abc234')).toBe('ABC234');
    expect(normalizeCode(' ab c-234 ')).toBe('ABC234');
  });

  it('rejects anything that is not a code', () => {
    for (const bad of ['ABC23', 'ABC2345', 'ABC10O', 'ABCIL2', 'AB/234', '', 42, null, undefined]) {
      expect(normalizeCode(bad)).toBeNull();
    }
  });
});

describe('expiry', () => {
  it('lasts 10 minutes', () => {
    expect(PAIRING_CODE_TTL_MS).toBe(600_000);
    const now = 1_000_000;
    const exp = codeExpiry(now);
    expect(isExpired(exp, now + PAIRING_CODE_TTL_MS - 1)).toBe(false);
    expect(isExpired(exp, now + PAIRING_CODE_TTL_MS)).toBe(true);
  });
});

describe('secrets', () => {
  const secret = 'a'.repeat(32);

  it('stores only a sha-256 hex hash', () => {
    const h = hashSecret(secret);
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain(secret);
  });

  it('matches the right secret only', () => {
    const h = hashSecret(secret);
    expect(secretMatches(secret, h)).toBe(true);
    expect(secretMatches('b'.repeat(32), h)).toBe(false);
    expect(secretMatches(secret, undefined)).toBe(false);
    expect(secretMatches(secret, 'short')).toBe(false);
  });
});

describe('input validation', () => {
  it('device ids and secrets', () => {
    expect(isDeviceId('0123456789abcdef')).toBe(true);
    expect(isDeviceId('short')).toBe(false);
    expect(isDeviceId('has/slash/0123456789')).toBe(false);
    expect(isDeviceSecret('0123456789abcdef0123456789abcdef')).toBe(true);
    expect(isDeviceSecret('XYZ')).toBe(false);
  });

  it('names and timezones', () => {
    expect(cleanName('  Living   room ', 40)).toBe('Living room');
    expect(cleanName('', 40)).toBeNull();
    expect(cleanName('x'.repeat(41), 40)).toBeNull();
    expect(isTimeZone('America/Vancouver')).toBe(true);
    expect(isTimeZone('Mars/Olympus')).toBe(false);
  });
});
