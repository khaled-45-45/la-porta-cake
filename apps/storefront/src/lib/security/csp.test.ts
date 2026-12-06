// @vitest-environment node
import {
  createNonce,
  FILE_CONTENT_SECURITY_POLICY,
  MAP_FRAME_SOURCE,
  pageContentSecurityPolicy,
} from './csp';

const directives = (policy: string) =>
  Object.fromEntries(
    policy.split('; ').map((part) => {
      const [name, ...values] = part.split(' ');
      return [name, values];
    }),
  );

describe('createNonce', () => {
  it('gives 128 random bits as base64, different every time', () => {
    const nonces = Array.from({ length: 1000 }, createNonce);
    expect(new Set(nonces).size).toBe(1000);
    for (const nonce of nonces) {
      expect(nonce).toMatch(/^[A-Za-z0-9+/]{22}==$/);
      expect(atob(nonce)).toHaveLength(16);
    }
  });

  it('uses every byte value over many nonces (no fixed or skewed bytes)', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 200; i += 1) {
      for (const char of atob(createNonce())) seen.add(char.charCodeAt(0));
    }
    expect(seen.size).toBeGreaterThan(240);
  });
});

describe('pageContentSecurityPolicy', () => {
  const nonce = createNonce();
  const policy = directives(pageContentSecurityPolicy(nonce));

  it('allows scripts and style elements by nonce only', () => {
    expect(policy['script-src']).toEqual(["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"]);
    expect(policy['style-src']).toEqual(["'self'", `'nonce-${nonce}'`]);
  });

  it('never allows inline scripts or eval in production', () => {
    const text = pageContentSecurityPolicy(nonce);
    expect(text).not.toMatch(/unsafe-eval|unsafe-hashes|\*/);
    expect(policy['script-src']).not.toContain("'unsafe-inline'");
    expect(policy['style-src']).not.toContain("'unsafe-inline'");
  });

  it('allows inline style attributes only, the one framework exception (next/image)', () => {
    expect(policy['style-src-attr']).toEqual(["'unsafe-inline'"]);
  });

  it('frames Google Maps’ embed address only, path included (decision 0015)', () => {
    expect(MAP_FRAME_SOURCE).toBe('https://www.google.com/maps/embed');
    expect(policy['frame-src']).toEqual([MAP_FRAME_SOURCE]);
    // The development policy frames the same address and nothing more.
    const development = directives(pageContentSecurityPolicy(nonce, { development: true }));
    expect(development['frame-src']).toEqual([MAP_FRAME_SOURCE]);
  });

  it('keeps everything else on this site and blocks plugins and base changes', () => {
    expect(policy).toMatchObject({
      'default-src': ["'self'"],
      'img-src': ["'self'"],
      'font-src': ["'self'"],
      'connect-src': ["'self'"],
      'object-src': ["'none'"],
      'base-uri': ["'none'"],
      'form-action': ["'self'"],
      'frame-ancestors': ["'none'"],
    });
  });

  it('adds what development needs, and only there', () => {
    const development = directives(pageContentSecurityPolicy(nonce, { development: true }));
    expect(development['script-src']).toContain("'unsafe-eval'");
    expect(development['style-src']).toContain("'unsafe-inline'");
  });

  it('is one header line and refuses a malformed nonce (no header injection)', () => {
    expect(pageContentSecurityPolicy(nonce)).not.toMatch(/[\r\n]/);
    for (const bad of ['', 'abc', `${nonce}\r\nSet-Cookie: x=1`, "x'; script-src *", nonce + 'A']) {
      expect(() => pageContentSecurityPolicy(bad)).toThrow('Invalid CSP nonce.');
    }
  });
});

describe('FILE_CONTENT_SECURITY_POLICY', () => {
  it('lets no file run code or be framed', () => {
    const policy = directives(FILE_CONTENT_SECURITY_POLICY);
    expect(policy['default-src']).toEqual(["'none'"]);
    expect(policy['script-src']).toBeUndefined();
    expect(policy['frame-ancestors']).toEqual(["'none'"]);
    expect(FILE_CONTENT_SECURITY_POLICY).not.toMatch(/nonce|unsafe/);
  });
});
