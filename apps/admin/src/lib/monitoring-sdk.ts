// The part of the Sentry SDK the browser uses (decision 0018), loaded by monitoring.ts only
// when monitoring is on. The plain browser SDK, errors only: the browser part of the Next.js
// SDK always brings performance tracing as well, about twice the download.
export { captureException, init } from '@sentry/browser';
