import { desc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  cancelSignInCode,
  confirmTwoStepSetup,
  createUser,
  getSessionUser,
  getTwoStepStatus,
  hashPassword,
  listUsers,
  MAX_ADDRESS_ATTEMPTS,
  MAX_FAILURES,
  mustSetUpTwoStep,
  renewRecoveryCodes,
  resetTwoStep,
  restartOwnTwoStep,
  signIn,
  signOut,
  startTwoStepSetup,
  updateUser,
  verifyPassword,
  verifySignInCode,
} from './auth';
import type { Database } from './client';
import { ForbiddenError } from './permissions';
import { auditLog } from './schema';
import { createTestDatabase } from './testing';
import { fromBase32, hotp, totpStep } from './totp';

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
    // Nothing secret comes back with the session, such as the password hash.
    expect(Object.keys(result.user).sort()).toEqual(['email', 'id', 'name', 'role', 'twoStep']);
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

/** The code an authenticator app would show for this key at this time. */
const codeAt = (secret: string, at: Date, steps = 0) =>
  hotp(fromBase32(secret), totpStep(at) + steps);

async function lastAudit(entityId: string) {
  const [row] = await db
    .select()
    .from(auditLog)
    .where(eq(auditLog.entityId, entityId))
    .orderBy(desc(auditLog.id))
    .limit(1);
  return row;
}

describe('two-step sign-in', () => {
  const email = 'twostep@example.test';
  const password = 'twostep-password-1';
  let owner: Awaited<ReturnType<typeof createUser>>;
  let secret: string;
  let recovery: string[];
  const t0 = new Date('2026-12-06T09:00:00Z');

  it('is required for owners until they set it up', async () => {
    owner = await createUser(db, null, { email, name: 'Two', role: 'owner', password });
    expect(mustSetUpTwoStep(owner)).toBe(true);
    expect(mustSetUpTwoStep({ role: 'staff', twoStep: false })).toBe(false);
    expect(mustSetUpTwoStep({ role: 'owner', twoStep: true })).toBe(false);
  });

  it('turns on only with a right code, then signs out other sessions', async () => {
    const first = await signIn(db, { email, password }, t0);
    const second = await signIn(db, { email, password }, t0);
    if (!first.ok || !second.ok) throw new Error('sign-in failed');

    secret = await startTwoStepSetup(db, owner);
    expect((await getTwoStepStatus(db, owner)).pendingSecret).toBe(secret);
    expect(await confirmTwoStepSetup(db, owner, '000000', first.token, t0)).toBeNull();

    const codes = await confirmTwoStepSetup(db, owner, codeAt(secret, t0), first.token, t0);
    expect(codes).toHaveLength(10);
    recovery = codes!;
    expect(await getSessionUser(db, first.token, t0)).toMatchObject({ twoStep: true });
    expect(await getSessionUser(db, second.token, t0)).toBeNull();
    expect(await getTwoStepStatus(db, owner)).toMatchObject({
      pendingSecret: null,
      recoveryCodesLeft: 10,
    });
    await expect(startTwoStepSetup(db, owner)).rejects.toThrow(/already on/);
    expect(await lastAudit(email)).toMatchObject({ userId: owner.id, detail: 'two-step:on' });
  });

  it('asks for a code after the right password, and starts the session only after it', async () => {
    const at = new Date(t0.getTime() + 60_000);
    const wrong = await signIn(db, { email, password: 'wrong-password' }, at);
    expect(wrong).toEqual({ ok: false, reason: 'invalid' });

    const step = await signIn(db, { email, password }, at);
    expect(step).toMatchObject({ ok: false, reason: 'code' });
    if (step.ok || step.reason !== 'code') throw new Error('expected the code step');

    expect(await verifySignInCode(db, { challenge: step.challenge, code: '123456' }, at)).toEqual({
      ok: false,
      reason: 'invalid',
    });
    const done = await verifySignInCode(
      db,
      { challenge: step.challenge, code: codeAt(secret, at) },
      at,
    );
    expect(done).toMatchObject({ ok: true, user: { email, twoStep: true } });
    // The code step is used up.
    expect(
      await verifySignInCode(db, { challenge: step.challenge, code: codeAt(secret, at) }, at),
    ).toEqual({ ok: false, reason: 'expired' });
  });

  it('refuses a code that was already used, and code steps that ran out', async () => {
    const at = new Date(t0.getTime() + 60_000);
    const step = await signIn(db, { email, password }, at);
    if (step.ok || step.reason !== 'code') throw new Error('expected the code step');
    // Same 30 seconds, same code as the previous test: refused.
    expect(
      await verifySignInCode(db, { challenge: step.challenge, code: codeAt(secret, at) }, at),
    ).toEqual({ ok: false, reason: 'invalid' });

    const late = new Date(at.getTime() + 6 * 60_000);
    expect(
      await verifySignInCode(db, { challenge: step.challenge, code: codeAt(secret, late) }, late),
    ).toEqual({ ok: false, reason: 'expired' });

    const another = await signIn(db, { email, password }, at);
    if (another.ok || another.reason !== 'code') throw new Error('expected the code step');
    await cancelSignInCode(db, another.challenge);
    const next = new Date(at.getTime() + 30_000);
    expect(
      await verifySignInCode(
        db,
        { challenge: another.challenge, code: codeAt(secret, next) },
        next,
      ),
    ).toEqual({ ok: false, reason: 'expired' });
  });

  it('counts wrong codes with wrong passwords, and locks the code step', async () => {
    const at = new Date('2026-12-06T10:00:00Z');
    const step = await signIn(db, { email, password }, at);
    if (step.ok || step.reason !== 'code') throw new Error('expected the code step');
    // The password attempt was number 1.
    for (let i = 1; i < MAX_FAILURES; i++) {
      expect(
        await verifySignInCode(db, { challenge: step.challenge, code: '000000' }, at),
      ).toMatchObject({ reason: 'invalid' });
    }
    expect(
      await verifySignInCode(db, { challenge: step.challenge, code: codeAt(secret, at) }, at),
    ).toEqual({ ok: false, reason: 'locked' });
    expect(await signIn(db, { email, password }, at)).toEqual({ ok: false, reason: 'locked' });
  });

  it('accepts each recovery code once, and records its use', async () => {
    const at = new Date('2026-12-06T11:00:00Z');
    const step = await signIn(db, { email, password }, at);
    if (step.ok || step.reason !== 'code') throw new Error('expected the code step');
    const done = await verifySignInCode(
      db,
      { challenge: step.challenge, code: recovery[0]!.toUpperCase() },
      at,
    );
    expect(done.ok).toBe(true);
    expect(await lastAudit(email)).toMatchObject({ detail: 'recovery-code-used' });
    expect((await getTwoStepStatus(db, owner)).recoveryCodesLeft).toBe(9);

    const again = await signIn(db, { email, password }, at);
    if (again.ok || again.reason !== 'code') throw new Error('expected the code step');
    expect(
      await verifySignInCode(db, { challenge: again.challenge, code: recovery[0]! }, at),
    ).toEqual({ ok: false, reason: 'invalid' });
  });

  it('renews recovery codes and moves to a new phone with a code', async () => {
    const at = new Date('2026-12-06T12:00:00Z');
    expect(await renewRecoveryCodes(db, owner, recovery[1]!, at)).toBe('wrong');
    const renewed = await renewRecoveryCodes(db, owner, codeAt(secret, at), at);
    expect(renewed).toHaveLength(10);
    expect(await lastAudit(email)).toMatchObject({ detail: 'recovery-codes:new' });

    expect(await restartOwnTwoStep(db, owner, '000000', at)).toBe('wrong');
    expect(await restartOwnTwoStep(db, owner, (renewed as string[])[0]!, at)).toBe('ok');
    const status = await getTwoStepStatus(db, owner);
    expect(status.enabledAt).toBeNull();
    expect(status.pendingSecret).toMatch(/^[A-Z2-7]{32}$/);
    expect(status.pendingSecret).not.toBe(secret);
    expect(status.recoveryCodesLeft).toBe(0);
    expect((await signIn(db, { email, password }, at)).ok).toBe(true);
  });

  it('can be reset by another owner or from the command line, not by oneself', async () => {
    const boss = await createUser(db, null, {
      email: 'boss2@example.test',
      name: 'Boss 2',
      role: 'owner',
      password: 'boss2-password-1',
    });
    const staff = await createUser(db, boss, {
      email: 'phone-lost@example.test',
      name: 'Lost',
      role: 'staff',
      password: 'lost-password-1',
    });
    const at = new Date('2026-12-06T13:00:00Z');
    const key = await startTwoStepSetup(db, staff);
    await confirmTwoStepSetup(db, staff, codeAt(key, at), undefined, at);
    const session = await signIn(db, { email: staff.email, password: 'lost-password-1' }, at);
    expect(session).toMatchObject({ reason: 'code' });

    await expect(resetTwoStep(db, staff, boss.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(resetTwoStep(db, boss, boss.id)).rejects.toThrow(/own code/);
    await resetTwoStep(db, boss, staff.id);
    expect(await lastAudit(staff.email)).toMatchObject({
      userId: boss.id,
      detail: 'two-step:reset',
    });
    expect((await signIn(db, { email: staff.email, password: 'lost-password-1' }, at)).ok).toBe(
      true,
    );

    await resetTwoStep(db, null, boss.id);
    expect(await lastAudit(boss.email)).toMatchObject({
      userId: null,
      detail: 'two-step:reset, command-line',
    });
    const users = await listUsers(db, boss);
    expect(users.find((u) => u.id === staff.id)).toMatchObject({ twoStep: false });
  });
});

describe('limits per network address', () => {
  it('stops guesses spread over many accounts from one address', async () => {
    const at = new Date('2026-12-06T14:00:00Z');
    const address = '203.0.113.7';
    const results = [];
    for (let i = 0; i <= MAX_ADDRESS_ATTEMPTS; i++) {
      results.push(
        await signIn(db, { email: `spray${i}@example.test`, password: 'guess', address }, at),
      );
    }
    expect(
      results.slice(0, MAX_ADDRESS_ATTEMPTS).every((r) => !r.ok && r.reason === 'invalid'),
    ).toBe(true);
    expect(results.at(-1)).toEqual({ ok: false, reason: 'locked' });
    // A right password from that address waits too; other addresses are not affected.
    expect(
      await signIn(db, { email: 'staff@example.test', password: 'staff-password-1', address }, at),
    ).toEqual({ ok: false, reason: 'locked' });
    expect(
      (
        await signIn(
          db,
          { email: 'staff@example.test', password: 'staff-password-1', address: '198.51.100.1' },
          at,
        )
      ).ok,
    ).toBe(true);
    const later = new Date(at.getTime() + 16 * 60_000);
    expect(
      (
        await signIn(
          db,
          { email: 'staff@example.test', password: 'staff-password-1', address },
          later,
        )
      ).ok,
    ).toBe(true);
  });
});

describe('audit log of accounts', () => {
  it('records who created and changed accounts, and what changed', async () => {
    const boss = await createUser(db, null, {
      email: 'audit-boss@example.test',
      name: 'Audit Boss',
      role: 'owner',
      password: 'audit-password-1',
    });
    expect(await lastAudit(boss.email)).toMatchObject({
      userId: null,
      action: 'create',
      entity: 'user',
      detail: 'role:owner, command-line',
    });
    const member = await createUser(db, boss, {
      email: 'audit-member@example.test',
      name: 'Member',
      role: 'staff',
      password: 'member-password-1',
    });
    expect(await lastAudit(member.email)).toMatchObject({
      userId: boss.id,
      action: 'create',
      detail: 'role:staff',
    });
    await updateUser(db, boss, member.id, { role: 'owner', password: 'member-password-2' });
    expect(await lastAudit(member.email)).toMatchObject({
      userId: boss.id,
      action: 'update',
      detail: 'role:owner, password',
    });
    await updateUser(db, boss, member.id, { isActive: false });
    expect(await lastAudit(member.email)).toMatchObject({ detail: 'deactivated' });
  });

  it('sets a forgotten password from the command line, keeping two-step sign-in', async () => {
    const at = new Date('2026-12-16T10:00:00Z');
    const owner = await createUser(db, null, {
      email: 'forgot@example.test',
      name: 'Forgot',
      role: 'owner',
      password: 'forgotten-password-1',
    });
    const key = await startTwoStepSetup(db, owner);
    await confirmTwoStepSetup(db, owner, codeAt(key, at), undefined, at);

    await updateUser(db, null, owner.id, { password: 'new-password-123' });
    expect(await lastAudit(owner.email)).toMatchObject({
      userId: null,
      detail: 'password, command-line',
    });
    expect(
      await signIn(db, { email: owner.email, password: 'forgotten-password-1' }, at),
    ).toMatchObject({ ok: false, reason: 'invalid' });
    expect(
      await signIn(db, { email: owner.email, password: 'new-password-123' }, at),
    ).toMatchObject({ ok: false, reason: 'code' });
    await expect(updateUser(db, null, owner.id, { password: 'short' })).rejects.toThrow();
  });

  it('does not let failed sign-in attempts lock out an authenticated user from managing 2FA', async () => {
    const at = new Date('2026-12-16T11:00:00Z');
    const owner = await createUser(db, null, {
      email: 'no-cross-lock@example.test',
      name: 'Owner',
      role: 'owner',
      password: 'owner-password-1',
    });
    const secret = await startTwoStepSetup(db, owner);
    await confirmTwoStepSetup(db, owner, codeAt(secret, at), undefined, at);

    for (let i = 0; i <= MAX_FAILURES; i++) {
      await signIn(db, { email: owner.email, password: 'wrong-password' }, at);
    }
    expect(await signIn(db, { email: owner.email, password: 'owner-password-1' }, at)).toEqual({
      ok: false,
      reason: 'locked',
    });

    const renewed = await renewRecoveryCodes(
      db,
      owner,
      codeAt(secret, new Date(at.getTime() + 30_000)),
      new Date(at.getTime() + 30_000),
    );
    expect(Array.isArray(renewed)).toBe(true);
  });
});
