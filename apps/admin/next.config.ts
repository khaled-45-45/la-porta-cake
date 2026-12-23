import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { parseSentryDsn, sentryBuildOptions } from '@la-porta/domain/monitoring';
import { parsePhotoHost } from '@la-porta/domain/photo-host';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';

import { readPhotoStore } from './src/lib/photo-settings';

// Same settings file as the storefront: .env.local at the repository root.
const rootEnv = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

// Error tracking (decision 0018): off unless NEXT_PUBLIC_SENTRY_DSN is set when building.
// A malformed DSN stops the build.
const sentryDsn = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

// Photo uploads (decision 0023): a wrong or half-set R2 or PHOTOS_PUBLIC_HOST setting stops
// the build, so the dashboard already live keeps running instead of failing to start.
readPhotoStore(process.env);
parsePhotoHost(process.env.PHOTOS_PUBLIC_HOST);

const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  // The dashboard is private: keep it out of search engines.
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Written into the build: an empty value lets the bundler drop the Sentry SDK entirely
  // when monitoring is off (src/lib/monitoring.ts). The DSN is not a secret.
  env: { NEXT_PUBLIC_SENTRY_DSN: sentryDsn?.dsn ?? '' },
  transpilePackages: ['@la-porta/domain', '@la-porta/db'],
  serverExternalPackages: ['pg'],
  experimental: {
    serverActions: {
      // Photo uploads: up to 4 MB per photo, plus form encoding.
      bodySizeLimit: '5mb',
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default sentryDsn
  ? withSentryConfig(nextConfig, sentryBuildOptions(process.env))
  : nextConfig;
