import { NextResponse, type NextRequest } from 'next/server';

/**
 * A first, cheap gate: without a session cookie every page goes to /login.
 * The real check (token valid, not expired, account active) runs on the server in
 * every page and action through lib/session.ts.
 */
export function proxy(request: NextRequest) {
  const hasCookie = request.cookies.has('lp_admin') || request.cookies.has('__Host-lp_admin');
  if (!hasCookie && request.nextUrl.pathname !== '/login') {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  // The tab icons (decision 0022) load on the sign-in page too, without a session.
  matcher: ['/((?!_next/|favicon.ico|icon.png).*)'],
};
