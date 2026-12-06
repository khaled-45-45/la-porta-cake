import { plainNotFound } from '@/lib/plain-not-found';

/**
 * Requests under /images that match no public photo. Existing photos in public/images are
 * served before any route, so only misses arrive here.
 *
 * Without this handler a miss showed Next.js's "page not found" shell, which draws its
 * content with scripts, and the no-script file policy for /images (next.config.ts) left
 * it blank. The plain-text 404 says what happened and needs no script.
 */
export const GET = plainNotFound;
export const HEAD = plainNotFound;
