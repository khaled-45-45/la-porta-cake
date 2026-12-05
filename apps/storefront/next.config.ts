import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// One settings file for the whole repository: .env.local at the root. Values already set
// in the environment (for example on Vercel) win, because loadEnvFile does not override.
const rootEnv = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

/**
 * Security headers for every response. The Content-Security-Policy only uses directives
 * that do not restrict scripts or styles (framing, base URL, form targets, plugins), so it
 * works with statically generated pages. A script policy needs per-request nonces and is
 * planned with the Phase 7 launch work. `scripts/check-routes.mjs` checks these headers.
 */
export const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@la-porta/domain', '@la-porta/db'],
  // The PostgreSQL driver runs as a normal Node.js module, not bundled.
  serverExternalPackages: ['pg'],
  images: {
    // Photos uploaded from the dashboard (decision 0017). Only the shop's own folders.
    remotePatterns: [
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com', pathname: '/products/**' },
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com', pathname: '/designs/**' },
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com', pathname: '/site/**' },
    ],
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
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
