import 'server-only';

import { can, getSessionUser, type Permission, type SessionUser } from '@la-porta/db';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { getDb } from './db';

/**
 * The session cookie: random token, HTTP-only, same-site, and Secure in production.
 * The `__Host-` prefix (production only, since it needs HTTPS) pins it to this host and path.
 */
export const SESSION_COOKIE =
  process.env.NODE_ENV === 'production' ? '__Host-lp_admin' : 'lp_admin';

/** The signed-in user for this request, or null. Checked against the database each time. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getSessionUser(getDb(), token);
});

/** For pages: sends visitors without a valid session to the sign-in page. */
export async function requireUser(permission?: Permission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (permission && !can(user.role, permission)) redirect('/?denied=1');
  return user;
}
