import { createHash, timingSafeEqual } from 'node:crypto';

import { revalidatePath } from 'next/cache';

import { readRevalidateSecret } from '@/lib/env';

/**
 * Called by the dashboard after every saved change (decision 0014):
 *   POST /api/revalidate  with  Authorization: Bearer <REVALIDATE_SECRET>
 * Marks every page as stale, so the next visit rebuilds it from the database.
 * The whole catalogue is small, so refreshing everything is simpler and safer than
 * working out which pages one change affects.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = readRevalidateSecret();
  if (!secret) return new Response(null, { status: 404 });

  const header = request.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  if (!sameSecret(token, secret)) return new Response(null, { status: 401 });

  revalidatePath('/', 'layout');
  return Response.json({ revalidated: true });
}

/** Compares digests so the time taken says nothing about the secret. */
function sameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}
