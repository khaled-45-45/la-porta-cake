// @vitest-environment node
import { NextRequest } from 'next/server';

import proxy, { config } from './proxy';

const NONCE = /'nonce-([A-Za-z0-9+/]{22}==)'/;

/** The request headers the proxy hands on to the page (NextResponse request overrides). */
function forwarded(response: Response, name: string) {
  return response.headers.get(`x-middleware-request-${name.toLowerCase()}`);
}

describe('proxy', () => {
  it('gives each page request a policy with a fresh nonce, on the response and the request', () => {
    const first = proxy(new NextRequest('http://localhost/ar/shop'));
    const second = proxy(new NextRequest('http://localhost/ar/shop'));
    const policy = first.headers.get('content-security-policy') ?? '';
    expect(policy).toMatch(NONCE);
    // Next.js reads the nonce from the request's policy while rendering the page.
    expect(forwarded(first, 'Content-Security-Policy')).toBe(policy);
    expect(policy.match(NONCE)?.[1]).not.toBe(
      second.headers.get('content-security-policy')?.match(NONCE)?.[1],
    );
  });

  it('keeps locale routing: / redirects to /ar, with the policy', () => {
    const response = proxy(new NextRequest('http://localhost/'));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get('location') ?? '').pathname).toBe('/ar');
    expect(response.headers.get('content-security-policy')).toMatch(NONCE);
  });

  it('keeps the other request headers and ignores a policy sent by the browser', () => {
    const response = proxy(
      new NextRequest('http://localhost/en', {
        headers: {
          'accept-language': 'ar',
          'content-security-policy': "script-src 'nonce-AAAAAAAAAAAAAAAAAAAAAA=='",
        },
      }),
    );
    const policy = forwarded(response, 'Content-Security-Policy') ?? '';
    expect(policy).toMatch(NONCE);
    expect(policy).not.toContain('AAAAAAAAAAAAAAAAAAAAAA==');
    expect(forwarded(response, 'accept-language')).toBe('ar');
  });

  it('sends an address that is not a valid slug to the localized 404, with the policy', () => {
    const response = proxy(new NextRequest('http://localhost/en/products/KITKAT-CAKE'));
    const policy = response.headers.get('content-security-policy') ?? '';
    expect(new URL(response.headers.get('x-middleware-rewrite') ?? '').pathname).toBe(
      '/en/_not-a-slug',
    );
    expect(policy).toMatch(NONCE);
    expect(forwarded(response, 'Content-Security-Policy')).toBe(policy);
  });

  it('sends no reporting header while error tracking is off', () => {
    expect(proxy(new NextRequest('http://localhost/ar')).headers.has('reporting-endpoints')).toBe(
      false,
    );
  });

  it('with error tracking on, allows Sentry and reports violations there (decision 0018)', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'https://abc123@o456.ingest.sentry.io/789');
    vi.resetModules();
    try {
      const { default: monitoredProxy } = await import('./proxy');
      const response = monitoredProxy(new NextRequest('http://localhost/ar'));
      const policy = response.headers.get('content-security-policy') ?? '';
      expect(policy).toContain("connect-src 'self' https://o456.ingest.sentry.io;");
      expect(policy).toContain('report-to csp-endpoint');
      expect(forwarded(response, 'Content-Security-Policy')).toBe(policy);
      expect(response.headers.get('reporting-endpoints')).toBe(
        'csp-endpoint="https://o456.ingest.sentry.io/api/789/security/?sentry_key=abc123"',
      );
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });

  it('runs for every page path, file-like ones included, but not for built files or photos', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`);
    for (const path of [
      '/',
      '/ar',
      '/en/shop',
      '/x.php',
      '/ar/products/a.b',
      '/ar/favicon.ico',
      '/ar/icon.svg',
      '/icon.svg.bak',
      '/en/manifest.webmanifest',
      '/api/x',
      '/api/revalidate/x',
      '/api/revalidates',
      '/ar/robots.txt',
      '/robots.txt.bak',
      '/sitemap.xml/x',
    ]) {
      expect(matcher.test(path), path).toBe(true);
    }
    for (const path of [
      '/_next/static/chunks/a.js',
      '/_next/image',
      '/images/products/a.jpg',
      // Browsers ask for the site icons and the web manifest at the root (decision 0022).
      '/favicon.ico',
      '/icon.svg',
      '/apple-icon.png',
      '/manifest.webmanifest',
      // The dashboard's refresh call must not get a locale prefix (decision 0017).
      '/api/revalidate',
      // Crawlers read these at the root (decision 0021).
      '/robots.txt',
      '/sitemap.xml',
    ]) {
      expect(matcher.test(path), path).toBe(false);
    }
  });
});
