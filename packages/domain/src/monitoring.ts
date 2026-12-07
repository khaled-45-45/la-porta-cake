/**
 * Error tracking with Sentry (decision 0018), shared by the storefront and the dashboard.
 *
 * Monitoring is off unless NEXT_PUBLIC_SENTRY_DSN is set. The DSN is not a secret: it only
 * lets a browser send error reports to one Sentry project, so it may reach the browser
 * bundle. Everything that leaves the site is kept to the error itself: no cookies, no
 * request bodies, no query strings, no IP address or user, no local variable values.
 *
 * No imports, so next.config.ts, the proxy, the browser and tests can all use it.
 */

/** What the apps need from a DSN: the DSN itself and the addresses its reports go to. */
export interface SentryDsn {
  dsn: string;
  /** Where the browser SDK sends errors (the page policy's `connect-src` must allow it). */
  ingestOrigin: string;
  /** Sentry's endpoint for Content Security Policy violation reports. */
  securityReportUri: string;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Reads NEXT_PUBLIC_SENTRY_DSN, such as `https://abc123@o456.ingest.de.sentry.io/789`.
 * Undefined when not set (monitoring off); throws when it is not a Sentry DSN, so a typo
 * stops the build or the server instead of silently losing every report.
 * Plain http is allowed for this computer only (local tests with a fake Sentry).
 */
export function parseSentryDsn(value: string | undefined): SentryDsn | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(invalidDsn());
  }
  const local = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);
  const projectId = url.pathname.match(/^(\/.*)?\/(\d+)$/);
  if (
    (url.protocol !== 'https:' && !local) ||
    !/^[a-z0-9]+$/i.test(url.username) ||
    url.password ||
    url.search ||
    url.hash ||
    !projectId
  ) {
    throw new Error(invalidDsn());
  }
  const prefix = projectId[1] ?? '';
  const id = projectId[2];
  return {
    dsn: raw,
    ingestOrigin: url.origin,
    securityReportUri: `${url.origin}${prefix}/api/${id}/security/?sentry_key=${url.username}`,
  };
}

const invalidDsn = () =>
  'NEXT_PUBLIC_SENTRY_DSN must be a Sentry DSN such as https://KEY@o123.ingest.sentry.io/456 ' +
  '(copy it from the Sentry project settings, Client Keys), or be left unset.';

/**
 * What the Sentry SDK may collect (its `dataCollection` option). Since SDK 11 the default
 * collects cookies, request bodies, headers and local variable values; this turns all of
 * that off. The dashboard's session cookie, passwords and two-step codes, and the
 * custom-order form's text, never reach Sentry.
 */
export const MONITORING_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  // Enough to tell a phone from a computer and the browser's language; nothing that
  // identifies the visitor (no IP forwarding headers, no cookies, no authorization) and
  // no other page's address (the referer could carry a query string).
  httpHeaders: { request: { allow: ['user-agent', 'accept-language'] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
};

/** The parts of a Sentry event that can carry personal data. */
interface ScrubbableEvent {
  user?: unknown;
  request?: {
    cookies?: unknown;
    data?: unknown;
    query_string?: unknown;
    headers?: Record<string, string>;
  };
}

const ALLOWED_HEADERS = new Set(MONITORING_DATA_COLLECTION.httpHeaders.request.allow);

/**
 * A second guard (Sentry's `beforeSend`), in case an integration adds data that
 * MONITORING_DATA_COLLECTION does not cover: drops the user, cookies, request body and
 * query string, and every request header outside the allowed few.
 */
export function scrubEvent<T extends ScrubbableEvent>(event: T): T {
  delete event.user;
  const request = event.request;
  if (request) {
    delete request.cookies;
    delete request.data;
    delete request.query_string;
    if (request.headers) {
      request.headers = Object.fromEntries(
        Object.entries(request.headers).filter(([name]) => ALLOWED_HEADERS.has(name.toLowerCase())),
      );
    }
  }
  return event;
}

/**
 * The options both apps pass to `Sentry.init`, on the server and in the browser.
 * Errors only: no performance tracing, no session replay, no user feedback widget.
 */
export function monitoringOptions(dsn: SentryDsn) {
  return {
    dsn: dsn.dsn,
    dataCollection: MONITORING_DATA_COLLECTION,
    beforeSend: scrubEvent,
  };
}

/**
 * The browser's options: the same, plus Next.js's own control-flow signals (redirect and
 * not-found), which are not errors. The Next.js SDK filters these on the server itself.
 */
export function browserMonitoringOptions(dsn: SentryDsn) {
  return {
    ...monitoringOptions(dsn),
    ignoreErrors: [/^NEXT_REDIRECT\b/, /^NEXT_HTTP_ERROR_FALLBACK\b/, /^NEXT_NOT_FOUND\b/],
  };
}

/**
 * The options for `withSentryConfig` in next.config.ts, used only when monitoring is on.
 *
 * Source maps (readable stack traces) are uploaded to Sentry only when SENTRY_AUTH_TOKEN,
 * SENTRY_ORG and SENTRY_PROJECT are set for the build; the token is a build secret and
 * never reaches the running site. Either way the browser's source maps are deleted from
 * the build, so visitors cannot download the source code. Sentry's build telemetry is off.
 */
export function sentryBuildOptions(env: Readonly<Record<string, string | undefined>>) {
  const value = (name: string) => env[name]?.trim() || undefined;
  const authToken = value('SENTRY_AUTH_TOKEN');
  return {
    org: value('SENTRY_ORG'),
    project: value('SENTRY_PROJECT'),
    authToken,
    telemetry: false,
    silent: !authToken,
    sourcemaps: { disable: !authToken, delete: true },
    widenClientFileUpload: true,
    // Errors only: leave out the SDK's tracing, session replay and debug code.
    bundleSizeOptimizations: {
      excludeDebugStatements: true,
      excludeTracing: true,
      excludeReplayIframe: true,
      excludeReplayShadowDom: true,
      excludeReplayWorker: true,
    },
    routeManifestInjection: false as const,
    suppressOnRouterTransitionStartWarning: true,
  };
}
