import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { and, asc, eq, gt, isNull, lt, ne, or, sql } from 'drizzle-orm';
import { z } from 'zod';

import { StoreError } from './admin-store';
import type { Database, Executor } from './client';
import { requirePermission, type Actor } from './permissions';
import {
  auditLog,
  loginAttempts,
  recoveryCodes,
  ROLES,
  sessions,
  signInChallenges,
  users,
  type Role,
} from './schema';
import {
  hashRecoveryCode,
  matchTotp,
  newRecoveryCodes,
  newTotpSecret,
  normalizeRecoveryCode,
} from './totp';

/**
 * Dashboard accounts and sessions (decision 0017).
 *
 * - Passwords are hashed with scrypt and a random salt per password.
 * - The session cookie holds a random 256-bit token; only its SHA-256 is stored, so a
 *   database leak does not reveal usable sessions.
 * - Two-step sign-in: an account with an authenticator app (TOTP, totp.ts) gets a short
 *   "code" step after the right password; the session starts only after the code. Owners
 *   must turn it on before they can change anything (`mustSetUpTwoStep`).
 * - Attempts are limited per e-mail address (MAX_FAILURES) and per network address
 *   (MAX_ADDRESS_ATTEMPTS) in each FAILURE_WINDOW_MINUTES window, whether or not the
 *   address has an account. Password and code attempts both count. Each attempt is counted
 *   in the database before it is checked, so attempts sent at the same moment cannot get
 *   past the limit.
 * - Every account change is written to the audit log, with what changed.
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
/** Per network address, across all e-mail addresses: room for a shop sharing one connection. */
export const MAX_ADDRESS_ATTEMPTS = 20;
export const FAILURE_WINDOW_MINUTES = 15;
/** How long the code step waits after the right password. */
export const CODE_STEP_MINUTES = 5;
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
  /** Signs in with a code from an authenticator app as well as the password. */
  twoStep: boolean;
}

/** Roles that must use two-step sign-in. */
export const TWO_STEP_REQUIRED_ROLES: readonly Role[] = ['owner'];

/** True while an account that must use two-step sign-in has not set it up yet. */
export function mustSetUpTwoStep(user: Pick<SessionUser, 'role' | 'twoStep'>): boolean {
  return TWO_STEP_REQUIRED_ROLES.includes(user.role) && !user.twoStep;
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

const twoStepOn = sql<boolean>`${users.totpEnabledAt} IS NOT NULL`;

export type SignInResult =
  | { ok: true; token: string; expiresAt: Date; user: SessionUser }
  | { ok: false; reason: 'invalid' | 'locked' }
  /** Right password; the account needs a code too. `challenge` goes in a short cookie. */
  | { ok: false; reason: 'code'; challenge: string; expiresAt: Date };

export type CodeResult =
  | { ok: true; token: string; expiresAt: Date; user: SessionUser }
  /** `expired`: the code step timed out or was locked; sign in with the password again. */
  | { ok: false; reason: 'invalid' | 'locked' | 'expired' };

/**
 * Checks the password. `address` is the visitor's network address as the host reports it
 * (see the dashboard's lib/client-address.ts), or null when unknown.
 */
export async function signIn(
  db: Database,
  input: { email: string; password: string; address?: string | null },
  now = new Date(),
): Promise<SignInResult> {
  const email = emailSchema.safeParse(input.email);
  if (!email.success || input.password.length > 200) return { ok: false, reason: 'invalid' };

  const key = email.data;
  if (await overLimit(db, key, input.address, now)) return { ok: false, reason: 'locked' };

  const [user] = await db.select().from(users).where(eq(users.email, key));
  dummyHash ??= hashPassword(randomBytes(16).toString('hex'));
  const valid = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash));
  if (!user || !valid || !user.isActive) return { ok: false, reason: 'invalid' };

  if (user.totpEnabledAt) {
    // The attempt count is kept until the code is right too.
    const challenge = randomBytes(32).toString('base64url');
    const expiresAt = new Date(now.getTime() + CODE_STEP_MINUTES * 60_000);
    await db
      .insert(signInChallenges)
      .values({ tokenHash: hashToken(challenge), userId: user.id, expiresAt });
    return { ok: false, reason: 'code', challenge, expiresAt };
  }
  const { id, name, role } = user;
  return startSession(db, { id, email: user.email, name, role, twoStep: false }, now);
}

/**
 * The code step: a code from the authenticator app, or one of the recovery codes.
 * Wrong codes count as failed attempts for the account and the network address.
 */
export async function verifySignInCode(
  db: Database,
  input: { challenge: string | undefined; code: string; address?: string | null },
  now = new Date(),
): Promise<CodeResult> {
  const { challenge } = input;
  if (!challenge || challenge.length > 100 || input.code.length > 50) {
    return { ok: false, reason: challenge ? 'invalid' : 'expired' };
  }
  const tokenHash = hashToken(challenge);
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      isActive: users.isActive,
      totpSecret: users.totpSecret,
      totpEnabledAt: users.totpEnabledAt,
    })
    .from(signInChallenges)
    .innerJoin(users, eq(users.id, signInChallenges.userId))
    .where(and(eq(signInChallenges.tokenHash, tokenHash), gt(signInChallenges.expiresAt, now)));
  if (!row || !row.isActive || !row.totpSecret || !row.totpEnabledAt) {
    return { ok: false, reason: 'expired' };
  }

  if (await overLimit(db, row.email, input.address, now)) {
    await db.delete(signInChallenges).where(eq(signInChallenges.tokenHash, tokenHash));
    return { ok: false, reason: 'locked' };
  }
  const factor = await useSecondFactor(db, row.id, row.totpSecret, input.code, now, {
    recovery: true,
  });
  if (!factor) return { ok: false, reason: 'invalid' };

  await db.delete(signInChallenges).where(eq(signInChallenges.tokenHash, tokenHash));
  if (factor === 'recovery') {
    await audit(db, row.id, 'update', row.email, ['recovery-code-used']);
  }
  const { id, email, name, role } = row;
  return startSession(db, { id, email, name, role, twoStep: true }, now);
}

/** Ends the code step, for "back" on the sign-in page. */
export async function cancelSignInCode(db: Database, challenge: string | undefined) {
  if (challenge && challenge.length <= 100) {
    await db.delete(signInChallenges).where(eq(signInChallenges.tokenHash, hashToken(challenge)));
  }
}

async function startSession(
  db: Database,
  user: SessionUser,
  now: Date,
): Promise<Extract<SignInResult, { ok: true }>> {
  // A full sign-in clears the account's count, including this attempt. The network
  // address keeps its count, so one known account cannot reset it for guesses at others.
  await db.delete(loginAttempts).where(eq(loginAttempts.key, user.email));
  await removeExpired(db, now);
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60_000);
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId: user.id, expiresAt });
  return { ok: true, token, expiresAt, user };
}

/** Old attempt windows, code steps and sessions: nothing reads them any more. */
async function removeExpired(db: Database, now: Date) {
  const windowStart = new Date(now.getTime() - FAILURE_WINDOW_MINUTES * 60_000);
  await db.delete(loginAttempts).where(lt(loginAttempts.windowStart, windowStart));
  await db.delete(signInChallenges).where(lt(signInChallenges.expiresAt, now));
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
}

/** Counts the attempt for the network address (when known) and the account. */
async function overLimit(
  db: Database,
  email: string,
  address: string | null | undefined,
  now: Date,
): Promise<boolean> {
  if (address && address.length <= 100) {
    if ((await countAttempt(db, `ip:${address}`, now)) > MAX_ADDRESS_ATTEMPTS) return true;
  }
  return (await countAttempt(db, email, now)) > MAX_FAILURES;
}

/**
 * Counts one attempt for the key, in a single statement, and returns how many attempts it
 * has in the current window, this one included. A new window starts once the last one is
 * FAILURE_WINDOW_MINUTES old. Counting before the check, atomically, means attempts sent
 * at the same moment each get their own number, so no more than the limit are ever checked
 * per window. (E-mail addresses never start with "ip:", so the two kinds of key cannot meet.)
 */
async function countAttempt(db: Executor, key: string, now: Date): Promise<number> {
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

/**
 * Accepts a code from the app (each at most once: a code seen before is refused, even
 * within its 30 seconds) or an unused recovery code, which is then used up.
 */
async function useSecondFactor(
  db: Executor,
  userId: string,
  secret: string,
  code: string,
  now: Date,
  { recovery: allowRecovery }: { recovery: boolean },
): Promise<'app' | 'recovery' | null> {
  const step = matchTotp(secret, code.replace(/\s/g, ''), now);
  if (step !== null) {
    const fresh = await db
      .update(users)
      .set({ totpLastStep: step })
      .where(
        and(eq(users.id, userId), or(isNull(users.totpLastStep), lt(users.totpLastStep, step))),
      )
      .returning({ id: users.id });
    return fresh.length > 0 ? 'app' : null;
  }
  const recovery = allowRecovery ? normalizeRecoveryCode(code) : null;
  if (!recovery) return null;
  const used = await db
    .delete(recoveryCodes)
    .where(
      and(eq(recoveryCodes.userId, userId), eq(recoveryCodes.codeHash, hashRecoveryCode(recovery))),
    )
    .returning({ userId: recoveryCodes.userId });
  return used.length > 0 ? 'recovery' : null;
}

export async function getSessionUser(
  db: Database,
  token: string | undefined,
  now = new Date(),
): Promise<SessionUser | null> {
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      twoStep: twoStepOn,
    })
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

// ---------------------------------------------------------------- two-step setup

export interface TwoStepStatus {
  enabledAt: Date | null;
  /** Set while setup has started but no code was confirmed yet: shown as a QR code. */
  pendingSecret: string | null;
  recoveryCodesLeft: number;
}

export async function getTwoStepStatus(db: Database, actor: Actor): Promise<TwoStepStatus> {
  const [user] = await db
    .select({ secret: users.totpSecret, enabledAt: users.totpEnabledAt })
    .from(users)
    .where(eq(users.id, actor.id));
  if (!user) throw new StoreError('not-found', 'No such account.');
  const [left] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(recoveryCodes)
    .where(eq(recoveryCodes.userId, actor.id));
  return {
    enabledAt: user.enabledAt,
    pendingSecret: user.enabledAt ? null : user.secret,
    recoveryCodesLeft: left?.count ?? 0,
  };
}

/** Starts (or restarts) setup with a new key. Refused once two-step sign-in is on. */
export async function startTwoStepSetup(db: Database, actor: Actor): Promise<string> {
  const secret = newTotpSecret();
  const updated = await db
    .update(users)
    .set({ totpSecret: secret, totpLastStep: null })
    .where(and(eq(users.id, actor.id), isNull(users.totpEnabledAt)))
    .returning({ id: users.id });
  if (updated.length === 0) throw new StoreError('exists', 'Two-step sign-in is already on.');
  return secret;
}

/**
 * Finishes setup with a code from the app. Returns the recovery codes, to show once, or
 * null when the code is wrong. Other sessions of the account, started with the password
 * alone, are signed out; `currentToken`'s session stays.
 */
export async function confirmTwoStepSetup(
  db: Database,
  actor: Actor,
  code: string,
  currentToken: string | undefined,
  now = new Date(),
): Promise<string[] | null> {
  const [user] = await db
    .select({ email: users.email, secret: users.totpSecret, enabledAt: users.totpEnabledAt })
    .from(users)
    .where(eq(users.id, actor.id));
  if (!user?.secret || user.enabledAt) {
    throw new StoreError('not-found', 'Start two-step setup first.');
  }
  const step = matchTotp(user.secret, code.replace(/\s/g, ''), now);
  if (step === null) return null;

  const codes = newRecoveryCodes();
  await db.transaction(async (tx) => {
    const updated = await tx
      .update(users)
      .set({ totpEnabledAt: now, totpLastStep: step })
      .where(
        and(
          eq(users.id, actor.id),
          isNull(users.totpEnabledAt),
          eq(users.totpSecret, user.secret!),
        ),
      )
      .returning({ id: users.id });
    if (updated.length === 0) throw new StoreError('not-found', 'Setup changed meanwhile.');
    await replaceRecoveryCodes(tx, actor.id, codes);
    await tx
      .delete(sessions)
      .where(
        and(
          eq(sessions.userId, actor.id),
          ne(sessions.tokenHash, currentToken ? hashToken(currentToken) : ''),
        ),
      );
    await audit(tx, actor.id, 'update', user.email, ['two-step:on']);
  });
  return codes;
}

/** Why a code for a change to one's own two-step sign-in was not accepted. */
export type CodeRefusal = 'wrong' | 'locked';

/**
 * For changes to one's own two-step sign-in: a code from the app or, where `recovery` is
 * allowed, a recovery code. Counted like sign-in attempts, so a session left open on a
 * shared computer cannot be used to guess codes.
 */
async function checkOwnCode(
  db: Database,
  actor: Actor,
  code: string,
  options: { recovery: boolean },
  now: Date,
): Promise<{ email: string } | CodeRefusal> {
  const [user] = await db
    .select({ email: users.email, secret: users.totpSecret, enabledAt: users.totpEnabledAt })
    .from(users)
    .where(eq(users.id, actor.id));
  if (!user?.secret || !user.enabledAt) {
    throw new StoreError('not-found', 'Two-step sign-in is not on.');
  }
  if (code.length > 50) return 'wrong';
  const attemptKey = `2fa:${user.email}`;
  if ((await countAttempt(db, attemptKey, now)) > MAX_FAILURES) return 'locked';
  if (!(await useSecondFactor(db, actor.id, user.secret, code, now, options))) return 'wrong';
  await db.delete(loginAttempts).where(eq(loginAttempts.key, attemptKey));
  return { email: user.email };
}

/** New recovery codes in place of the old ones, after a code from the app. */
export async function renewRecoveryCodes(
  db: Database,
  actor: Actor,
  code: string,
  now = new Date(),
): Promise<string[] | CodeRefusal> {
  const user = await checkOwnCode(db, actor, code, { recovery: false }, now);
  if (typeof user === 'string') return user;
  const codes = newRecoveryCodes();
  await db.transaction(async (tx) => {
    await replaceRecoveryCodes(tx, actor.id, codes);
    await audit(tx, actor.id, 'update', user.email, ['recovery-codes:new']);
  });
  return codes;
}

/**
 * Moves two-step sign-in to a new phone: after a code from the old app or a recovery
 * code, setup starts again with a new key.
 */
export async function restartOwnTwoStep(
  db: Database,
  actor: Actor,
  code: string,
  now = new Date(),
): Promise<'ok' | CodeRefusal> {
  const user = await checkOwnCode(db, actor, code, { recovery: true }, now);
  if (typeof user === 'string') return user;
  await db.transaction(async (tx) => {
    await clearTwoStep(tx, actor.id);
    await tx.update(users).set({ totpSecret: newTotpSecret() }).where(eq(users.id, actor.id));
    await audit(tx, actor.id, 'update', user.email, ['two-step:new-phone']);
  });
  return 'ok';
}

/**
 * Turns off another account's two-step sign-in, for a lost phone, and signs it out
 * everywhere. Owners must set it up again at their next sign-in. `actor` is null only
 * from the command line (`pnpm db:reset-two-step`), for an owner locked out of their own.
 */
export async function resetTwoStep(
  db: Database,
  actor: Actor | null,
  userId: string,
): Promise<void> {
  if (actor) {
    requirePermission(actor, 'users.manage');
    if (userId === actor.id) {
      throw new StoreError('invalid', 'Use your own code or a recovery code instead.');
    }
  }
  await db.transaction(async (tx) => {
    const [user] = await tx.select({ email: users.email }).from(users).where(eq(users.id, userId));
    if (!user) throw new StoreError('not-found', 'No such account.');
    await clearTwoStep(tx, userId);
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await audit(tx, actor?.id ?? null, 'update', user.email, [
      'two-step:reset',
      ...(actor ? [] : ['command-line']),
    ]);
  });
}

async function clearTwoStep(tx: Executor, userId: string) {
  await tx
    .update(users)
    .set({ totpSecret: null, totpEnabledAt: null, totpLastStep: null })
    .where(eq(users.id, userId));
  await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
  await tx.delete(signInChallenges).where(eq(signInChallenges.userId, userId));
}

async function replaceRecoveryCodes(tx: Executor, userId: string, codes: string[]) {
  await tx.delete(recoveryCodes).where(eq(recoveryCodes.userId, userId));
  await tx
    .insert(recoveryCodes)
    .values(
      codes.map((code) => ({ userId, codeHash: hashRecoveryCode(normalizeRecoveryCode(code)!) })),
    );
}

// ---------------------------------------------------------------- account management

/**
 * Account changes in the audit log. The entity id is the e-mail address, which never
 * changes and says who it was at a glance.
 */
async function audit(
  ex: Executor,
  actorId: string | null,
  action: 'create' | 'update',
  email: string,
  details: string[],
) {
  await ex.insert(auditLog).values({
    userId: actorId,
    action,
    entity: 'user',
    entityId: email,
    detail: details.length > 0 ? details.join(', ') : null,
  });
}

/** Creates an account. `actor` is null only for the first owner, from the command line. */
export async function createUser(
  db: Database,
  actor: Actor | null,
  input: NewUser,
): Promise<SessionUser> {
  if (actor) requirePermission(actor, 'users.manage');
  const data = newUserSchema.parse(input);
  const passwordHash = await hashPassword(data.password);
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, data.email));
    if (existing) throw new StoreError('exists', 'An account with this e-mail already exists.');
    const [row] = await tx
      .insert(users)
      .values({ email: data.email, name: data.name, role: data.role, passwordHash })
      .returning({ id: users.id, email: users.email, name: users.name, role: users.role });
    await audit(tx, actor?.id ?? null, 'create', row!.email, [
      `role:${row!.role}`,
      ...(actor ? [] : ['command-line']),
    ]);
    return { ...row!, twoStep: false };
  });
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
      twoStep: twoStepOn,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.createdAt));
}

/**
 * Changes an account. `actor` is null only from the command line (`pnpm db:reset-password`),
 * for an owner who forgot their password: only someone who controls the database can do that.
 */
export async function updateUser(
  db: Database,
  actor: Actor | null,
  userId: string,
  changes: { role?: Role; isActive?: boolean; password?: string },
): Promise<void> {
  if (actor) requirePermission(actor, 'users.manage');
  if (userId === actor?.id && (changes.role === 'staff' || changes.isActive === false)) {
    // Keeps at least the acting owner able to manage the shop.
    throw new Error('You cannot remove your own owner access.');
  }
  const set: Partial<typeof users.$inferInsert> = {};
  const details: string[] = [];
  if (changes.role) {
    set.role = z.enum(ROLES).parse(changes.role);
    details.push(`role:${set.role}`);
  }
  if (changes.isActive !== undefined) {
    set.isActive = changes.isActive;
    details.push(changes.isActive ? 'activated' : 'deactivated');
  }
  if (changes.password !== undefined) {
    set.passwordHash = await hashPassword(passwordSchema.parse(changes.password));
    details.push('password');
  }
  if (details.length === 0) return;
  await db.transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set(set)
      .where(eq(users.id, userId))
      .returning({ email: users.email });
    if (!user) throw new StoreError('not-found', 'No such account.');
    // A changed role, password or deactivation signs the account out everywhere.
    await tx.delete(sessions).where(eq(sessions.userId, userId));
    await tx.delete(signInChallenges).where(eq(signInChallenges.userId, userId));
    await audit(tx, actor?.id ?? null, 'update', user.email, [
      ...details,
      ...(actor ? [] : ['command-line']),
    ]);
  });
}
