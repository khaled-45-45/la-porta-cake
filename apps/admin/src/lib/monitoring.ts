import { browserMonitoringOptions, parseSentryDsn } from '@la-porta/domain/monitoring';

/**
 * Error tracking in the dashboard's browser pages (decision 0018). Off unless
 * NEXT_PUBLIC_SENTRY_DSN was set when the dashboard was built. next.config.ts writes the
 * value into the build (an empty string when it is not set), so a build without it ships
 * none of the Sentry SDK's code. With it, the SDK loads as a separate file after the page
 * starts. Form contents, passwords and codes are not collected (@la-porta/domain/monitoring).
 */

/** Starts Sentry in the browser (instrumentation-client.ts). */
export function startBrowserMonitoring(): void {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    const dsn = parseSentryDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
    if (!dsn) return;
    void import('./monitoring-sdk').then((sdk) => sdk.init(browserMonitoringOptions(dsn)));
  }
}

/**
 * Reports what the error page (app/global-error.tsx) caught while drawing the page in the
 * browser (a value thrown in the browser may be anything, not only an Error). An error
 * with a `digest` happened on the server: the server reported it already
 * (instrumentation.ts), and the browser only sees a placeholder.
 */
export function reportRenderError(error: unknown): void {
  if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    if (error instanceof Error && 'digest' in error && error.digest) return;
    void import('./monitoring-sdk').then((sdk) => sdk.captureException(error));
  }
}
