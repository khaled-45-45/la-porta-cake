import 'server-only';

import {
  can,
  getSessionUser,
  mustSetUpTwoStep,
  type Permission,
  type SessionUser,
} from '@la-porta/db';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { getDb } from './db';

const production = process.env.NODE_ENV === 'production';

/**
 * The session cookie: random token, HTTP-only, same-site, and Secure in production.
 * The `__Host-` prefix (production only, since it needs HTTPS) pins it to this host and path.
 */
export const SESSION_COOKIE = production ? '__Host-lp_admin' : 'lp_admin';

/** Holds the sign-in's code step for a few minutes, after the right password. */
export const CODE_COOKIE = production ? '__Host-lp_admin_code' : 'lp_admin_code';

/** Where an account sets up two-step sign-in. */
export const SECURITY_PATH = '/security';

export const cookieOptions = (expires: Date) => ({
  httpOnly: true,
  secure: production,
  sameSite: 'lax' as const,
  path: '/',
  expires,
});

/** The signed-in user for this request, or null. Checked against the database each time. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getSessionUser(getDb(), token);
});

/** For the account's own security page: any signed-in user, two-step sign-in set up or not. */
export async function requireSignedIn(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

/**
 * For pages: sends visitors without a valid session to the sign-in page, and owners
 * without two-step sign-in to set it up first.
 */
export async function requireUser(permission?: Permission): Promise<SessionUser> {
  const user = await requireSignedIn();
  if (mustSetUpTwoStep(user)) redirect(SECURITY_PATH);
  if (permission && !can(user.role, permission)) redirect('/?denied=1');
  return user;
}

export const TWO_STEP_FIRST =
  'لازم تفعّل التحقق بخطوتين أول، من صفحة «حماية الحساب»، وبعدها بتقدر تعدّل.';
