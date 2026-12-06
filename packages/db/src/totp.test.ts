import { describe, expect, it } from 'vitest';

import {
  fromBase32,
  hashRecoveryCode,
  hotp,
  matchTotp,
  newRecoveryCodes,
  newTotpSecret,
  normalizeRecoveryCode,
  otpauthUri,
  toBase32,
  totpStep,
} from './totp';

// RFC 6238 appendix B: the SHA-1 key is the ASCII text "12345678901234567890".
const RFC_KEY = Buffer.from('12345678901234567890');

describe('base32', () => {
  it('matches RFC 4648 and round-trips', () => {
    expect(toBase32(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    expect(fromBase32('mzxw6ytboi').toString()).toBe('foobar');
    expect(fromBase32(toBase32(RFC_KEY))).toEqual(RFC_KEY);
    expect(() => fromBase32('not base32!')).toThrow();
  });

  it('makes 160-bit keys', () => {
    const secret = newTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(fromBase32(secret)).toHaveLength(20);
    expect(newTotpSecret()).not.toBe(secret);
  });
});

describe('codes', () => {
  it('matches the RFC 6238 test values (last 6 of the 8 digits)', () => {
    const vectors: [number, string][] = [
      [59, '94287082'],
      [1111111109, '07081804'],
      [1111111111, '14050471'],
      [1234567890, '89005924'],
      [2000000000, '69279037'],
    ];
    for (const [seconds, expected] of vectors) {
      expect(hotp(RFC_KEY, totpStep(new Date(seconds * 1000)), 8)).toBe(expected);
      expect(hotp(RFC_KEY, totpStep(new Date(seconds * 1000)))).toBe(expected.slice(2));
    }
  });

  it('accepts the current code and one step either side, and says which step', () => {
    const secret = toBase32(RFC_KEY);
    const now = new Date(1234567890 * 1000);
    const step = totpStep(now);
    expect(matchTotp(secret, hotp(RFC_KEY, step), now)).toBe(step);
    expect(matchTotp(secret, hotp(RFC_KEY, step - 1), now)).toBe(step - 1);
    expect(matchTotp(secret, hotp(RFC_KEY, step + 1), now)).toBe(step + 1);
    expect(matchTotp(secret, hotp(RFC_KEY, step - 2), now)).toBeNull();
    expect(matchTotp(secret, '12345', now)).toBeNull();
    expect(matchTotp(secret, 'abcdef', now)).toBeNull();
  });

  it('builds the address authenticator apps read', () => {
    const uri = new URL(otpauthUri('JBSWY3DPEHPK3PXP', 'owner@example.test', 'La Porta Cake'));
    expect(uri.protocol).toBe('otpauth:');
    expect(uri.host).toBe('totp');
    expect(decodeURIComponent(uri.pathname)).toBe('/La Porta Cake:owner@example.test');
    expect(Object.fromEntries(uri.searchParams)).toEqual({
      secret: 'JBSWY3DPEHPK3PXP',
      issuer: 'La Porta Cake',
      algorithm: 'SHA1',
      digits: '6',
      period: '30',
    });
  });
});

describe('recovery codes', () => {
  it('are ten distinct, easy-to-copy codes', () => {
    const codes = newRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const code of codes) expect(code).toMatch(/^[a-hj-km-np-z2-9]{5}-[a-hj-km-np-z2-9]{5}$/);
  });

  it('are read with or without the dash, in any case', () => {
    expect(normalizeRecoveryCode('ABCDE-fghjk')).toBe('abcdefghjk');
    expect(normalizeRecoveryCode(' abcde fghjk ')).toBe('abcdefghjk');
    expect(normalizeRecoveryCode('123456')).toBeNull();
    expect(hashRecoveryCode('abcdefghjk')).toMatch(/^[0-9a-f]{64}$/);
  });
});
