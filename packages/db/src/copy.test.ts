import { getTableName, sql } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';

import {
  confirmTwoStepSetup,
  createUser,
  signIn,
  startTwoStepSetup,
  verifySignInCode,
} from './auth';
import type { Database } from './client';
import { CopyError, copyDatabase, tablesToCopy } from './copy';
import {
  auditLog,
  loginAttempts,
  products,
  recoveryCodes,
  sessions,
  signInChallenges,
  storeSettings,
  users,
} from './schema';
import { seedContent } from './seed';
import { readV1Content } from './test-content';
import { createTestDatabase } from './testing';
import { fromBase32, hotp, totpStep } from './totp';

const codeAt = (secret: string, at: Date) => hotp(fromBase32(secret), totpStep(at));

const email = 'owner@example.test';
const password = 'owner-password-1';
const t0 = new Date('2026-12-16T09:00:00Z');

/** A local database as the shop uses it: content, an owner with two-step sign-in, a session. */
async function usedDatabase(): Promise<{ db: Database; secret: string }> {
  const db = await createTestDatabase();
  await seedContent(db, readV1Content());
  const owner = await createUser(db, null, { email, name: 'Owner', role: 'owner', password });
  const first = await signIn(db, { email, password }, t0);
  if (!first.ok) throw new Error('sign-in failed');
  const secret = await startTwoStepSetup(db, owner);
  await confirmTwoStepSetup(db, owner, codeAt(secret, t0), first.token, t0);
  await signIn(db, { email, password }, t0); // leaves a code-step challenge
  await signIn(db, { email, password: 'wrong-password-1' }, t0); // counts an attempt
  return { db, secret };
}

describe('copyDatabase', () => {
  it('copies content, accounts and the audit log, but no sign-in state', async () => {
    const { db: source, secret } = await usedDatabase();
    const target = await createTestDatabase();

    const copied = await copyDatabase(source, target);
    expect(copied.find((c) => c.table === 'products')?.rows).toBeGreaterThan(0);
    expect(copied.map((c) => c.table)).not.toContain('sessions');

    for (const table of [products, storeSettings, users, recoveryCodes, auditLog]) {
      const [a, b] = await Promise.all([source.select().from(table), target.select().from(table)]);
      expect(b, getTableName(table)).toEqual(a);
      expect(a.length, getTableName(table)).toBeGreaterThan(0);
    }
    for (const table of [sessions, signInChallenges, loginAttempts]) {
      expect(await source.select().from(table), getTableName(table)).not.toEqual([]);
      expect(await target.select().from(table), getTableName(table)).toEqual([]);
    }

    // The owner signs in on the new database with the same password and authenticator app.
    const later = new Date(t0.getTime() + 5 * 60_000);
    const step = await signIn(target, { email, password }, later);
    expect(step).toMatchObject({ ok: false, reason: 'code' });
    if (step.ok || step.reason !== 'code') return;
    const code = await verifySignInCode(
      target,
      { challenge: step.challenge, code: codeAt(secret, later) },
      later,
    );
    expect(code.ok).toBe(true);

    // New audit entries continue after the copied ones.
    const copiedIds = (await source.select({ id: auditLog.id }).from(auditLog)).map((r) => r.id);
    await createUser(target, null, {
      email: 'staff@example.test',
      name: 'Staff',
      role: 'staff',
      password: 'staff-password-1',
    });
    const ids = (await target.select({ id: auditLog.id }).from(auditLog)).map((r) => r.id);
    expect(Math.max(...ids)).toBe(Math.max(...copiedIds) + 1);
  });

  it('refuses a target that already holds data', async () => {
    const { db: source } = await usedDatabase();
    const target = await createTestDatabase();
    await seedContent(target, readV1Content());
    await expect(copyDatabase(source, target)).rejects.toThrow(CopyError);
    await expect(copyDatabase(source, target)).rejects.toThrow(/already holds data/);
  });

  it('refuses databases on different migrations, and leaves the target empty', async () => {
    const source = await createTestDatabase();
    await seedContent(source, readV1Content());
    await source.execute(sql`
      DELETE FROM drizzle.__drizzle_migrations
      WHERE id = (SELECT max(id) FROM drizzle.__drizzle_migrations)`);
    const target = await createTestDatabase();
    await expect(copyDatabase(source, target)).rejects.toThrow(/missing migrations/);
    expect(await target.select().from(products)).toEqual([]);
  });

  it('lists parents before the tables that point at them', () => {
    const order = tablesToCopy();
    for (const [i, table] of order.entries()) {
      for (const key of getTableConfig(table).foreignKeys) {
        expect(order.indexOf(key.reference().foreignTable), getTableName(table)).toBeLessThan(i);
      }
    }
  });
});
