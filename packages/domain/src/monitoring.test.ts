import { describe, expect, it } from 'vitest';

import {
  MONITORING_DATA_COLLECTION,
  monitoringOptions,
  parseSentryDsn,
  scrubEvent,
} from './monitoring';

describe('parseSentryDsn', () => {
  it('is off when the setting is missing or blank', () => {
    expect(parseSentryDsn(undefined)).toBeUndefined();
    expect(parseSentryDsn('')).toBeUndefined();
    expect(parseSentryDsn('   ')).toBeUndefined();
  });

  it('reads a sentry.io DSN, EU region included', () => {
    expect(parseSentryDsn(' https://abc123@o456.ingest.de.sentry.io/789 ')).toEqual({
      dsn: 'https://abc123@o456.ingest.de.sentry.io/789',
      ingestOrigin: 'https://o456.ingest.de.sentry.io',
      securityReportUri: 'https://o456.ingest.de.sentry.io/api/789/security/?sentry_key=abc123',
    });
  });

  it('keeps a self-hosted path prefix and port', () => {
    expect(parseSentryDsn('https://key1@sentry.example.com:8443/errors/12')).toMatchObject({
      ingestOrigin: 'https://sentry.example.com:8443',
      securityReportUri: 'https://sentry.example.com:8443/errors/api/12/security/?sentry_key=key1',
    });
  });

  it('allows plain http only on this computer', () => {
    expect(parseSentryDsn('http://key1@127.0.0.1:9999/1')?.ingestOrigin).toBe(
      'http://127.0.0.1:9999',
    );
    expect(() => parseSentryDsn('http://key1@o1.ingest.sentry.io/1')).toThrow(
      /NEXT_PUBLIC_SENTRY_DSN/,
    );
  });

  it('refuses anything that is not a DSN', () => {
    for (const value of [
      'abc123',
      'https://o456.ingest.sentry.io/789', // no key
      'https://abc123@o456.ingest.sentry.io/', // no project
      'https://abc123@o456.ingest.sentry.io/project', // project is a number
      'https://abc:secret@o456.ingest.sentry.io/789', // old secret keys are not for browsers
      'https://abc123@o456.ingest.sentry.io/789?x=1',
      'ftp://abc123@o456.ingest.sentry.io/789',
      'https://a"b@o456.ingest.sentry.io/789',
    ]) {
      expect(() => parseSentryDsn(value), value).toThrow(/NEXT_PUBLIC_SENTRY_DSN/);
    }
  });

  it('gives addresses that are safe inside a Content-Security-Policy header', () => {
    const dsn = parseSentryDsn('https://abc123@o456.ingest.sentry.io/789')!;
    for (const value of [dsn.ingestOrigin, dsn.securityReportUri]) {
      expect(value).not.toMatch(/[\s;,'"]/);
    }
  });
});

describe('what reaches Sentry', () => {
  it('collects no cookies, bodies, query strings, users, local variables or database data', () => {
    expect(MONITORING_DATA_COLLECTION).toMatchObject({
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    });
    expect(MONITORING_DATA_COLLECTION.httpHeaders.response).toBe(false);
    expect(MONITORING_DATA_COLLECTION.httpHeaders.request.allow).toEqual([
      'user-agent',
      'accept-language',
    ]);
  });

  it('strips personal data an integration might still add', () => {
    const event = scrubEvent({
      message: 'boom',
      user: { ip_address: '203.0.113.9', id: '1' },
      request: {
        url: 'https://example.com/ar/shop',
        cookies: { lp_admin: 'session' },
        data: { name: 'Customer', phone: '0790000000' },
        query_string: 'q=cake',
        headers: {
          'User-Agent': 'Phone',
          Cookie: 'lp_admin=session',
          Authorization: 'Bearer x',
          'X-Forwarded-For': '203.0.113.9',
          'x-revalidate-secret': 'secret',
          referer: 'https://example.com/ar/shop?q=private',
          'Accept-Language': 'ar',
        },
      },
    });
    expect(event).toEqual({
      message: 'boom',
      request: {
        url: 'https://example.com/ar/shop',
        headers: { 'User-Agent': 'Phone', 'Accept-Language': 'ar' },
      },
    });
  });

  it('leaves an event without request data alone', () => {
    expect(scrubEvent({ message: 'boom', request: undefined })).toEqual({ message: 'boom' });
  });

  it('builds the Sentry.init options from the DSN', () => {
    const options = monitoringOptions(parseSentryDsn('https://abc123@o456.ingest.sentry.io/789')!);
    expect(options.dsn).toBe('https://abc123@o456.ingest.sentry.io/789');
    expect(options.dataCollection).toBe(MONITORING_DATA_COLLECTION);
    expect(options.beforeSend).toBe(scrubEvent);
    // Errors only: nothing turns on tracing or session replay.
    expect(Object.keys(options).sort()).toEqual(['beforeSend', 'dataCollection', 'dsn']);
  });
});
