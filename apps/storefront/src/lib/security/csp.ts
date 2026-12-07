/**
 * Content Security Policy (Phase 7, decision 0014). Cross-cutting platform code: no
 * framework imports, so the proxy, next.config.ts and tests can all use it.
 *
 * Pages get a per-request nonce (proxy.ts). Next.js reads the nonce from the request's
 * Content-Security-Policy header and adds it to every script it renders, so only scripts
 * from this response can run ('strict-dynamic' lets them load the page's own chunks).
 *
 * One framework exception: `style-src-attr 'unsafe-inline'`. next/image writes inline
 * `style` attributes (fill images are positioned that way), and blocking them would break
 * every photo's layout. It allows style attributes only: no script, no <style> element.
 *
 * One frame: the shop's Google map on the contact page (decision 0015). `frame-src` names
 * Google's embed address, path included, so no other page of Google or any other site can
 * be framed. It is in every page's policy, not just the contact page's: after client-side
 * navigation the browser keeps the policy of the page that was loaded first.
 *
 * Error tracking (decision 0018), only when NEXT_PUBLIC_SENTRY_DSN is set: `connect-src`
 * adds the Sentry project's ingest address, where the browser sends errors, and in
 * production the policy reports its own violations there too (`report-uri`, and
 * `report-to` with the Reporting-Endpoints header from reportingEndpoints()). Scripts are
 * unchanged: the Sentry SDK is part of the site's own bundle, loaded under the nonce.
 */

import type { SentryDsn } from '@la-porta/domain/monitoring';

/** The Reporting API group name that `report-to` and the Reporting-Endpoints header share. */
const REPORT_GROUP = 'csp-endpoint';

/** The only address a page may frame: Google Maps' embed (decision 0015). */
export const MAP_FRAME_SOURCE = 'https://www.google.com/maps/embed';

/** 128 bits of randomness, base64: unguessable and safe inside a header. */
const NONCE_BYTES = 16;
const NONCE_PATTERN = /^[A-Za-z0-9+/]{22}==$/;

/** A fresh nonce from the platform's cryptographic random source (Web Crypto). */
export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

const serialize = (directives: Record<string, readonly string[]>) =>
  Object.entries(directives)
    .map(([name, values]) => (values.length ? `${name} ${values.join(' ')}` : name))
    .join('; ');

/**
 * The policy for pages, Server Action responses, redirects and 404 pages.
 * Development needs 'unsafe-eval' (React rebuilds server error stacks with eval) and
 * inline styles (the error overlay), as the Next.js 16 CSP guide says; production
 * needs neither. `monitoring` is the parsed Sentry DSN, when error tracking is on.
 */
export function pageContentSecurityPolicy(
  nonce: string,
  { development = false, monitoring }: { development?: boolean; monitoring?: SentryDsn } = {},
): string {
  if (!NONCE_PATTERN.test(nonce)) throw new Error('Invalid CSP nonce.');
  const nonceSource = `'nonce-${nonce}'`;
  return serialize({
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      nonceSource,
      "'strict-dynamic'",
      ...(development ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", development ? "'unsafe-inline'" : nonceSource],
    'style-src-attr': ["'unsafe-inline'"],
    'img-src': ["'self'"],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(monitoring ? [monitoring.ingestOrigin] : [])],
    'frame-src': [MAP_FRAME_SOURCE],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
    ...(monitoring && !development
      ? { 'report-uri': [monitoring.securityReportUri], 'report-to': [REPORT_GROUP] }
      : {}),
  });
}

/**
 * The Reporting-Endpoints header that goes with a page policy's `report-to`, or undefined
 * when there is nothing to report to (monitoring off, or development).
 */
export function reportingEndpoints({
  development = false,
  monitoring,
}: { development?: boolean; monitoring?: SentryDsn } = {}): string | undefined {
  if (!monitoring || development) return undefined;
  return `${REPORT_GROUP}="${monitoring.securityReportUri}"`;
}

/**
 * The policy for files the proxy does not see: built assets (/_next/static) and public
 * photos (/images). None of them is a page, so nothing may run or be framed if one is
 * opened directly. (The image optimizer, /_next/image, sends its own sandbox policy.)
 */
export const FILE_CONTENT_SECURITY_POLICY = serialize({
  'default-src': ["'none'"],
  'img-src': ["'self'"],
  'style-src': ["'self'"],
  'font-src': ["'self'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
  'frame-ancestors': ["'none'"],
});
