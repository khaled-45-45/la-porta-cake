// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reportRenderError, startBrowserMonitoring } from './monitoring';

const sdk = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }));
vi.mock('./monitoring-sdk', () => sdk);

/** Lets the SDK's dynamic import settle. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('browser monitoring (decision 0018)', () => {
  beforeEach(() => {
    sdk.init.mockClear();
    sdk.captureException.mockClear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('loads nothing and reports nothing while the DSN is not set', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    startBrowserMonitoring();
    reportRenderError(new Error('boom'));
    await settle();
    expect(sdk.init).not.toHaveBeenCalled();
    expect(sdk.captureException).not.toHaveBeenCalled();
  });

  it('starts Sentry with the privacy settings, errors only', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://abc123@o456.ingest.sentry.io/789');
    startBrowserMonitoring();
    await settle();
    expect(sdk.init).toHaveBeenCalledOnce();
    const options = sdk.init.mock.calls[0]![0];
    expect(options.dsn).toBe('https://abc123@o456.ingest.sentry.io/789');
    expect(options.dataCollection).toMatchObject({ cookies: false, httpBodies: [] });
    expect(options.tracesSampleRate).toBeUndefined();
    expect(options.ignoreErrors).toHaveLength(3);
  });

  it('reports errors caught in the browser, but not server errors already reported', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://abc123@o456.ingest.sentry.io/789');
    const browserError = new Error('boom');
    reportRenderError(browserError);
    reportRenderError(Object.assign(new Error('server'), { digest: '123' }));
    reportRenderError('a thrown string');
    reportRenderError(null);
    await settle();
    expect(sdk.captureException.mock.calls).toEqual([[browserError], ['a thrown string'], [null]]);
  });
});
