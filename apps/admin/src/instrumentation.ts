import type { Instrumentation } from 'next';

// Runs once when the dashboard server starts. Wrong settings (no database, an http
// storefront in production, a malformed Blob host) stop it at once instead of failing on
// the first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { readAdminEnv } = await import('./lib/env');
    readAdminEnv();

    // Error tracking (decision 0018), only when NEXT_PUBLIC_SENTRY_DSN was set at build.
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      const { monitoringOptions, parseSentryDsn } = await import('@la-porta/domain/monitoring');
      const dsn = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
      if (dsn) (await import('@sentry/nextjs')).init(monitoringOptions(dsn));
    }
  }
}

/**
 * Errors on the server (pages, actions, the sign-in gate) go to Sentry with the page
 * address only: no cookies, form contents, passwords or codes. Next.js still writes them
 * to the server log.
 */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    (await import('@sentry/nextjs')).captureRequestError(...args);
  }
};
