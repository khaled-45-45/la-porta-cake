import type { Instrumentation } from 'next';

// Runs once when the server starts. Invalid settings stop the server immediately
// instead of failing on the first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { readServerEnv } = await import('./lib/env');
    readServerEnv();

    // Error tracking (decision 0018), only when NEXT_PUBLIC_SENTRY_DSN was set at build.
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      const { monitoringOptions, parseSentryDsn } = await import('@la-porta/domain/monitoring');
      const dsn = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
      if (dsn) (await import('@sentry/nextjs')).init(monitoringOptions(dsn));
    }
  }
}

/**
 * Errors on the server (pages, the custom-order action, the proxy) go to Sentry with the
 * page address, never the form's contents. Next.js still writes them to the server log.
 */
export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    (await import('@sentry/nextjs')).captureRequestError(...args);
  }
};
