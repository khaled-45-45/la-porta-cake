import { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';

import { routing } from './i18n/routing';
import { createNonce, pageContentSecurityPolicy } from './lib/security/csp';

const handleLocale = createMiddleware(routing);

/**
 * Runs before every page request (Next.js 16 `proxy.ts`, formerly middleware.ts).
 *
 * 1. Content Security Policy (decision 0014): a fresh nonce per request. The policy is
 *    set on the request, where Next.js reads the nonce while rendering and adds it to
 *    its scripts, and on the response, where the browser enforces it.
 * 2. Locale routing: `/` → `/ar` (307), `/fr` → `/ar/fr` (decision 0012). next-intl
 *    forwards the request headers, the policy included, to the page.
 */
export default function proxy(request: NextRequest) {
  const policy = pageContentSecurityPolicy(createNonce(), {
    development: process.env.NODE_ENV === 'development',
  });
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);

  const response = handleLocale(new NextRequest(request, { headers }));
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  // Every path that can show a page, file-like ones included (`/x.php` and `/api/x` get
  // the localized 404 with a nonce; the site has no API routes). Left out: built assets
  // and the image optimizer (/_next), the public photos (/images) and /favicon.ico, which
  // next.config.ts and app/images, app/favicon.ico cover with a no-script policy. A
  // public file added later (robots.txt, icons) must be left out here too.
  matcher: ['/((?!_next/|_vercel/|images/|favicon\\.ico$).*)'],
};
