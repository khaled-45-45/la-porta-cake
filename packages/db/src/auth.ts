import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';

import { StoreError } from './admin-store';
import type { Database } from './client';
import { requirePermission, type Actor } from './permissions';
import { loginAttempts, ROLES, sessions, users, type Role } from './schema';

/**
 * Dashboard accounts and sessions (decision 0017).
 *
 * - Passwords are hashed with scrypt and a random salt per password.
 * - The session cookie holds a random 256-bit token; only its SHA-256 is stored, so a
 *   database leak does not reveal usable sessions.
 * - After MAX_FAILURES wrong passwords for an address, sign-in is refused for the rest
 *   of the window, whether or not the address has an account. Each attempt is counted in
 *   the database before its password is checked, so attempts sent at the same moment
 *   cannot get past the limit.
 */

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_LENGTH = 64;

export const SESSION_DAYS = 7;
export const MAX_FAILURES = 5;
export const FAILURE_WINDOW_MINUTES = 15;
export const PASSWORD_MIN_LENGTH = 10;

export const emailSchema = z.email().trim().toLowerCase().max(200);
export const passwordSchema = z.string().min(PASSWORD_MIN_LENGTH).max(200);
export const newUserSchema = z.strictObject({
  email: emailSchema,
  name: z.string().trim().min(1).max(100),
  role: z.enum(ROLES),
  password: passwordSchema,
});
export type NewUser = z.input<typeof newUserSchema>;

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH, SCRYPT);
  return [
    'scrypt',
    SCRYPT.N,
    SCRYPT.r,
    SCRYPT.p,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, n, r, p, salt, key] = stored.split('$');
  if (algorithm !== 'scrypt' || !n || !r || !p || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64'), expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT.maxmem,
  });
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Compared against when the address has no account, so both cases take the same time. */
let dummyHash: Promise<string> | undefined;

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export type SignInResult =
  | { ok: true; token: string; expiresAt: Date; user: SessionUser }
  | { ok: false; reason: 'invalid' | 'locked' };

export async function signIn(
  db: Database,
  input: { email: string; password: string },
  now = new Date(),
): Promise<SignInResult> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success || input.password.length > 200) return { ok: false, reason: 'invalid' };

  const key = email.data;
  if ((await countAttempt(db, key, now)) > MAX_FAILURES) return { ok: false, reason: 'locked' };

  const [user] = await db.select().from(users).where(eq(users.email, key));
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'));
  const valid = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash));
  if (!user || !valid || !user.isActive) return { ok: false, reason: 'invalid' };

  // The right password clears the count, including this attempt.
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key));
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60_000);
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId: user.id, expiresAt });
  return {
    ok: true,
    token,
    expiresAt,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}

/**
 * Counts one sign-in attempt for the address, in a single statement, and returns how many
 * attempts it has in the current window, this one included. A new window starts once the
 * last one is FAILURE_WINDOW_MINUTES old. Counting before the password check, atomically,
 * means attempts sent at the same moment each get their own number, so no more than
 * MAX_FAILURES passwords are ever checked per window.
 */
async function countAttempt(db: Database, key: string, now: Date): Promise<number> {
  const windowStart = new Date(now.getTime() - FAILURE_WINDOW_MINUTES * 60_000);
  const inWindow = sql`${loginAttempts.windowStart} > ${windowStart.toISOString()}::timestamptz`;
  const [row] = await db
    .insert(loginAttempts)
    .values({ key, failures: 1, windowStart: now })
    .onConflictDoUpdate({
      target: loginAttempts.key,
      set: {
        failures: sql`CASE WHEN ${inWindow} THEN ${loginAttempts.failures} + 1 ELSE 1 END`,
        windowStart: sql`CASE WHEN ${inWindow} THEN ${loginAttempts.windowStart} ELSE ${now.toISOString()}::timestamptz END`,
      },
    })
    .returning({ failures: loginAttempts.failures });
  return row!.failures;
}

export async function getSessionUser(
  db: Database,
  token: string | undefined,
  now = new Date(),
): Promise<SessionUser | null> {
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, now),
        eq(users.isActive, true),
      ),
    );
  return row ?? null;
}

export async function signOut(db: Database, token: string | undefined): Promise<void> {
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

// ---------------------------------------------------------------- account management

/** Creates an account. `actor` is null only for the first owner, from the command line. */
export async function createUser(
  db: Database,
  actor: Actor | null,
  input: NewUser,
): Promise<SessionUser> {
  if (actor) requirePermission(actor, 'users.manage');
  const data = newUserSchema.parse(input);
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, data.email));
  if (existing) throw new StoreError('exists', 'An account with this e-mail already exists.');
  const [row] = await db
    .insert(users)
    .values({
      email: data.email,
      name: data.name,
      role: data.role,
      passwordHash: await hashPassword(data.password),
    })
    .returning({ id: users.id, email: users.email, name: users.name, role: users.role });
  return row!;
}

export async function listUsers(db: Database, actor: Actor) {
  requirePermission(actor, 'users.manage');
  return db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.createdAt));
}

export async function updateUser(
  db: Database,
  actor: Actor,
  userId: string,
  changes: { role?: Role; isActive?: boolean; password?: string },
): Promise<void> {
  requirePermission(actor, 'users.manage');
  if (userId === actor.id && (changes.role === 'staff' || changes.isActive === false)) {
    // Keeps at least the acting owner able to manage the shop.
    throw new Error('You cannot remove your own owner access.');
  }
  const set: Partial<typeof users.$inferInsert> = {};
  if (changes.role) set.role = z.enum(ROLES).parse(changes.role);
  if (changes.isActive !== undefined) set.isActive = changes.isActive;
  if (changes.password !== undefined) {
    set.passwordHash = await hashPassword(passwordSchema.parse(changes.password));
  }
  if (Object.keys(set).length === 0) return;
  await db.transaction(async (tx) => {
    await tx.update(users).set(set).where(eq(users.id, userId));
    // A changed role, password or deactivation signs the account out everywhere.
    await tx.delete(sessions).where(eq(sessions.userId, userId));
  });
}
