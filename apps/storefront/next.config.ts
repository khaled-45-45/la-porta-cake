import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import { FILE_CONTENT_SECURITY_POLICY } from './src/lib/security/csp';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/**
 * Security headers for every response (decision 0014; `scripts/check-routes.mjs` checks
 * them on pages, redirects, 404s, Server Action responses, images and files).
 *
 * The Content-Security-Policy is not in this list: pages get a per-request policy with a
 * nonce from `src/proxy.ts`. Responses the proxy does not see (built assets, public
 * photos, /favicon.ico) get the no-script file policy below; the image optimizer sends
 * its own sandbox policy. So every page, redirect and file response carries exactly one
 * policy. Only two kinds of plain-text error carry none: the image optimizer's error
 * answers (they keep these headers) and a path with broken percent-encoding, which
 * Next.js rejects before any of this runs (docs/deployment.md, section 5).
 *
 * Strict-Transport-Security is not sent here: it belongs to the HTTPS host and is
 * configured there once HTTPS is confirmed (docs/deployment.md).
 */
export const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
  // No other site's window may keep a reference to ours (WhatsApp links open as usual).
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const fileHeaders = [{ key: 'Content-Security-Policy', value: FILE_CONTENT_SECURITY_POLICY }];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The domain package ships TypeScript source; Next compiles it.
  transpilePackages: ['@la-porta/domain'],
  images: {
    // The optimizer serves the public photos only, without query strings; any other
    // path answers 400 (private review files are outside public/ as well, decision 0010).
    localPatterns: [{ pathname: '/images/**', search: '' }],
  },
  experimental: {
    serverActions: {
      // The only server action is the custom-order form: about 1,200 characters of
      // text at most. 32 KB leaves room for Arabic text (several bytes per character)
      // and form encoding, and refuses anything larger before it is parsed.
      bodySizeLimit: '32kb',
    },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/_next/static/:path*', headers: fileHeaders },
      { source: '/images/:path*', headers: fileHeaders },
      { source: '/favicon.ico', headers: fileHeaders },
    ];
  },
};

export default withNextIntl(nextConfig);
