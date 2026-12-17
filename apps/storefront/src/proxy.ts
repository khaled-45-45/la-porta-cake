import { parseSentryDsn } from '@la-porta/domain/monitoring';
import createMiddleware from 'next-intl/middleware';
import { NextRequest, NextResponse } from 'next/server';

import { routing } from './i18n/routing';
import { invalidRecordPath } from './lib/record-path';
import { createNonce, pageContentSecurityPolicy, reportingEndpoints } from './lib/security/csp';

const handleLocale = createMiddleware(routing);

const policyOptions = {
  development: process.env.NODE_ENV === 'development',
  // Error tracking (decision 0018): undefined unless NEXT_PUBLIC_SENTRY_DSN was set at build.
  monitoring: parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN),
};
const reportTo = reportingEndpoints(policyOptions);

/**
 * Runs before every page request (Next.js 16 `proxy.ts`, formerly middleware.ts).
 *
 * 1. Content Security Policy (decision 0014): a fresh nonce per request. The policy is
 *    set on the request, where Next.js reads the nonce while rendering and adds it to
 *    its scripts, and on the response, where the browser enforces it. With error
 *    tracking on (decision 0018), violations are reported to Sentry.
 * 2. An address under a product, design or category that is not a valid slug renders the
 *    localized 404 ([...rest]/page.tsx) and never reaches the record page (decision 0017).
 * 3. Locale routing: `/` → `/ar` (307), `/fr` → `/ar/fr` (decision 0012). next-intl
 *    forwards the request headers, the policy included, to the page.
 */
export default function proxy(request: NextRequest) {
  const policy = pageContentSecurityPolicy(createNonce(), policyOptions);
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);

  const locale = invalidRecordPath(request.nextUrl.pathname);
  const response = locale
    ? NextResponse.rewrite(new URL(`/${locale}/_not-a-slug`, request.url), {
        request: { headers },
      })
    : handleLocale(new NextRequest(request, { headers }));
  response.headers.set('Content-Security-Policy', policy);
  if (reportTo) response.headers.set('Reporting-Endpoints', reportTo);
  return response;
}

export const config = {
  // Every path that can show a page, file-like ones included (`/x.php` and `/api/x` get
  // the localized 404 with a nonce). Left out: built assets and the image optimizer
  // (/_next), the public photos (/images), which next.config.ts and app/images cover
  // with a no-script policy, the site icons and the web manifest (decision 0022), which
  // browsers expect at the root and next.config.ts covers the same way, the dashboard's
  // refresh call /api/revalidate (decision 0017), which must not get a locale prefix,
  // and /robots.txt and /sitemap.xml (decision 0021), which crawlers expect at the root.
  // A public file or API route added later must be left out here too.
  matcher: [
    '/((?!_next/|_vercel/|images/|favicon\\.ico$|icon\\.png$|apple-icon\\.png$|manifest\\.webmanifest$|api/revalidate$|robots\\.txt$|sitemap\\.xml$).*)',
  ],
};
