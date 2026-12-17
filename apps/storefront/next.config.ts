import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { parsePhotoHost } from '@la-porta/domain/photo-host';
import { parseSentryDsn, sentryBuildOptions } from '@la-porta/domain/monitoring';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import { FILE_CONTENT_SECURITY_POLICY } from './src/lib/security/csp';

// One settings file for the whole repository: .env.local at the root. Values already set
// in the environment (for example on Vercel) win, because loadEnvFile does not override.
const rootEnv = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// The shop's own photo store (decisions 0017 and 0023). Without it, no remote photo is
// optimized. Read at build time: a change needs a new deploy.
const photoHost = parsePhotoHost(process.env.PHOTOS_PUBLIC_HOST);

// Error tracking (decision 0018): off unless NEXT_PUBLIC_SENTRY_DSN is set when building.
// A malformed DSN stops the build.
const sentryDsn = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

/**
 * Security headers for every response (decision 0014; `scripts/check-routes.mjs` checks
 * them on pages, redirects, 404s, Server Action responses, images and files).
 *
 * The Content-Security-Policy is not in this list: pages get a per-request policy with a
 * nonce from `src/proxy.ts`. Responses the proxy does not see (built assets, public
 * photos, the site icons and web manifest, /robots.txt, /sitemap.xml, /api/revalidate)
 * get the no-script file policy below; the image optimizer sends its own sandbox policy.
 * So every page, redirect and file response carries exactly one policy. Only two kinds of
 * plain-text error carry none: the image optimizer's error answers (they keep these
 * headers) and a path with broken percent-encoding, which Next.js rejects before any of
 * this runs (docs/deployment.md, section 5).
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
  // Written into the build: an empty value lets the bundler drop the Sentry SDK entirely
  // when monitoring is off (src/lib/monitoring.ts). The DSN is not a secret.
  env: { NEXT_PUBLIC_SENTRY_DSN: sentryDsn?.dsn ?? '' },
  // The workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@la-porta/domain', '@la-porta/db'],
  // The PostgreSQL driver runs as a normal Node.js module, not bundled.
  serverExternalPackages: ['pg'],
  images: {
    // The optimizer serves the public photos only, without query strings; any other
    // local path answers 400 (private review files are outside public/ as well,
    // decision 0010).
    localPatterns: [{ pathname: '/images/**', search: '' }],
    // Photos uploaded from the dashboard (decisions 0017 and 0023): only the shop's own
    // photo store (PHOTOS_PUBLIC_HOST, its R2 bucket's domain) and only its photo folders,
    // without query strings. Any other address answers 400, so the optimizer cannot be
    // used to serve someone else's files from this domain. On Netlify these patterns
    // become the Image CDN's allowed remote images. Browsers load the photos through the
    // optimizer (same origin), so the page policy's `img-src 'self'` covers them. A photo
    // shown without next/image would need the host added to img-src in
    // src/lib/security/csp.ts.
    remotePatterns: photoHost
      ? (['products', 'designs', 'site'] as const).map((folder) => ({
          protocol: 'https' as const,
          hostname: photoHost,
          pathname: `/${folder}/**`,
          search: '',
        }))
      : [],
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
      // The site icons and the web manifest (decision 0022), outside the proxy.
      { source: '/favicon.ico', headers: fileHeaders },
      { source: '/icon.png', headers: fileHeaders },
      { source: '/apple-icon.png', headers: fileHeaders },
      { source: '/manifest.webmanifest', headers: fileHeaders },
      // Answered outside the proxy for crawlers (decision 0021).
      { source: '/robots.txt', headers: fileHeaders },
      { source: '/sitemap.xml', headers: fileHeaders },
      // The dashboard's refresh call (decision 0017) answers JSON, outside the proxy.
      { source: '/api/revalidate', headers: fileHeaders },
    ];
  },
};

export default sentryDsn
  ? withSentryConfig(withNextIntl(nextConfig), sentryBuildOptions(process.env))
  : withNextIntl(nextConfig);
