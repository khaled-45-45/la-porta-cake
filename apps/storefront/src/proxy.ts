import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';

import { routing } from './i18n/routing';
import { invalidRecordPath } from './lib/record-path';

// Next.js 16 runs this file (formerly middleware.ts) before each matching request.
// It adds the locale prefix: `/` → `/ar` (307), `/fr` → `/ar/fr` (decision 0012).
const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const locale = invalidRecordPath(request.nextUrl.pathname);
  if (locale) {
    // Any unknown path under the locale renders the localized 404 ([...rest]/page.tsx).
    return NextResponse.rewrite(new URL(`/${locale}/_not-a-slug`, request.url));
  }
  return intl(request);
}

export const config = {
  // Everything except API routes, Next.js internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
