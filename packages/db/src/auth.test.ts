import { beforeAll, describe, expect, it } from 'vitest';

import {
  createUser,
  getSessionUser,
  hashPassword,
  MAX_FAILURES,
  signIn,
  signOut,
  updateUser,
  verifyPassword,
} from './auth';
import type { Database } from './client';
import { ForbiddenError } from './permissions';
import { createTestDatabase } from './testing';

let db: Database;

beforeAll(async () => {
  db = await createTestDatabase();
});

describe('passwords', () => {
  it('verify only the right password, with a new salt each time', async () => {
    const a = await hashPassword('correct horse battery');
    const b = await hashPassword('correct horse battery');
    expect(a).not.toBe(b);
    expect(await verifyPassword('correct horse battery', a)).toBe(true);
    expect(await verifyPassword('wrong password!!', a)).toBe(false);
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
  });
});

describe('sign-in and sessions', () => {
  it('signs in case-insensitively and resolves the session', async () => {
    await createUser(db, null, {
      email: 'Owner@Example.test',
      name: 'Owner',
      role: 'owner',
      password: 'owner-password-1',
    });
    const result = await signIn(db, { email: 'OWNER@example.test', password: 'owner-password-1' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(await getSessionUser(db, result.token)).toMatchObject({
      email: 'owner@example.test',
      role: 'owner',
    });

    await signOut(db, result.token);
    expect(await getSessionUser(db, result.token)).toBeNull();
  });

  it('expires sessions', async () => {
    const result = await signIn(db, { email: 'owner@example.test', password: 'owner-password-1' });
    if (!result.ok) throw new Error('sign-in failed');
    const later = new Date(result.expiresAt.getTime() + 1);
    expect(await getSessionUser(db, result.token, later)).toBeNull();
  });

  it('locks an address after repeated wrong passwords, then unlocks it', async () => {
    await createUser(db, null, {
      email: 'staff@example.test',
      name: 'Staff',
      role: 'staff',
      password: 'staff-password-1',
    });
    const now = new Date('2026-12-05T10:00:00Z');
    for (let i = 0; i < MAX_FAILURES; i++) {
      expect(await signIn(db, { email: 'staff@example.test', password: 'wrong' }, now)).toEqual({
        ok: false,
        reason: 'invalid',
      });
    }
    const locked = await signIn(
      db,
      { email: 'staff@example.test', password: 'staff-password-1' },
      now,
    );
    expect(locked).toEqual({ ok: false, reason: 'locked' });

    const later = new Date(now.getTime() + 16 * 60_000);
    expect(
      (await signIn(db, { email: 'staff@example.test', password: 'staff-password-1' }, later)).ok,
    ).toBe(true);
  });

  it('counts wrong passwords sent at the same moment', async () => {
    await createUser(db, null, {
      email: 'burst@example.test',
      name: 'Burst',
      role: 'staff',
      password: 'burst-password-1',
    });
    const now = new Date('2026-12-05T12:00:00Z');
    const attempts = 20;
    const results = await Promise.all(
      Array.from({ length: attempts }, (_, i) =>
        signIn(db, { email: 'burst@example.test', password: `wrong-password-${i}` }, now),
      ),
    );
    const reasons = results.map((r) => (r.ok ? 'ok' : r.reason));
    expect(reasons.filter((r) => r === 'invalid')).toHaveLength(MAX_FAILURES);
    expect(reasons.filter((r) => r === 'locked')).toHaveLength(attempts - MAX_FAILURES);
    expect(
      await signIn(db, { email: 'burst@example.test', password: 'burst-password-1' }, now),
    ).toEqual({ ok: false, reason: 'locked' });
  });

  it('signs out a deactivated account and refuses its sign-in', async () => {
    const owner = await createUser(db, null, {
      email: 'boss@example.test',
      name: 'Boss',
      role: 'owner',
      password: 'boss-password-1',
    });
    const member = await createUser(db, owner, {
      email: 'temp@example.test',
      name: 'Temp',
      role: 'staff',
      password: 'temp-password-1',
    });
    const session = await signIn(db, { email: 'temp@example.test', password: 'temp-password-1' });
    if (!session.ok) throw new Error('sign-in failed');

    await updateUser(db, owner, member.id, { isActive: false });
    expect(await getSessionUser(db, session.token)).toBeNull();
    expect((await signIn(db, { email: 'temp@example.test', password: 'temp-password-1' })).ok).toBe(
      false,
    );
  });

  it('lets only owners manage accounts, and not remove their own access', async () => {
    const staff = await signIn(db, { email: 'staff@example.test', password: 'staff-password-1' });
    if (!staff.ok) throw new Error('sign-in failed');
    await expect(
      createUser(db, staff.user, {
        email: 'x@example.test',
        name: 'X',
        role: 'owner',
        password: 'x-password-123',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const owner = await signIn(db, { email: 'boss@example.test', password: 'boss-password-1' });
    if (!owner.ok) throw new Error('sign-in failed');
    await expect(updateUser(db, owner.user, owner.user.id, { role: 'staff' })).rejects.toThrow(
      /own owner access/,
    );
  });

  it('refuses weak passwords', async () => {
    await expect(
      createUser(db, null, {
        email: 'w@example.test',
        name: 'W',
        role: 'staff',
        password: 'short',
      }),
    ).rejects.toThrow();
  });
});
