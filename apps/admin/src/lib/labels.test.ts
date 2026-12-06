import { describe, expect, it } from 'vitest';

import { readAdminEnv } from './env';
import { auditDetail, photoSrc } from './labels';

describe('photo addresses', () => {
  it('serves repository photos from the storefront and keeps uploaded ones', () => {
    expect(photoSrc('/images/products/a.jpg', 'http://localhost:3000')).toBe(
      'http://localhost:3000/images/products/a.jpg',
    );
    const blob = 'https://abc.public.blob.vercel-storage.com/products/a-1234abcd.jpg';
    expect(photoSrc(blob, 'http://localhost:3000')).toBe(blob);
  });
});

describe('dashboard settings', () => {
  it('requires a database and defaults the storefront to localhost:3000', () => {
    expect(() => readAdminEnv({})).toThrow(/DATABASE_URL/);
    expect(readAdminEnv({ DATABASE_URL: 'postgres://x' })).toMatchObject({
      storefrontUrl: 'http://localhost:3000',
      revalidateSecret: undefined,
      blobToken: undefined,
      blobHost: undefined,
      uploadsEnabled: false,
    });
  });

  it('needs an https storefront in production, except on this computer', () => {
    const production = { DATABASE_URL: 'postgres://x', NODE_ENV: 'production' };
    expect(() => readAdminEnv(production)).toThrow(/required in production/);
    expect(() => readAdminEnv({ ...production, STOREFRONT_URL: 'http://laporta.example' })).toThrow(
      /https/,
    );
    expect(
      readAdminEnv({ ...production, STOREFRONT_URL: 'https://laporta.example' }),
    ).toMatchObject({ storefrontUrl: 'https://laporta.example' });
    expect(readAdminEnv({ ...production, STOREFRONT_URL: 'http://localhost:3000' })).toMatchObject({
      storefrontUrl: 'http://localhost:3000',
    });
    expect(
      readAdminEnv({ DATABASE_URL: 'postgres://x', STOREFRONT_URL: 'http://192.168.1.5:3000' })
        .storefrontUrl,
    ).toBe('http://192.168.1.5:3000');
  });

  it('turns uploads on only with the Blob token and the store host', () => {
    const base = { DATABASE_URL: 'postgres://x', BLOB_READ_WRITE_TOKEN: 'token' };
    expect(readAdminEnv(base).uploadsEnabled).toBe(false);
    expect(
      readAdminEnv({ ...base, BLOB_PUBLIC_HOST: 'https://Abc123.public.blob.vercel-storage.com/' }),
    ).toMatchObject({ blobHost: 'abc123.public.blob.vercel-storage.com', uploadsEnabled: true });
    expect(() => readAdminEnv({ ...base, BLOB_PUBLIC_HOST: 'evil.example.com' })).toThrow(
      /BLOB_PUBLIC_HOST/,
    );
  });

  it('accepts only an origin for the storefront', () => {
    expect(
      readAdminEnv({ DATABASE_URL: 'postgres://x', STOREFRONT_URL: 'https://laporta.example/' })
        .storefrontUrl,
    ).toBe('https://laporta.example');
    expect(() =>
      readAdminEnv({ DATABASE_URL: 'postgres://x', STOREFRONT_URL: 'https://x.example/path' }),
    ).toThrow(/origin/);
  });
});

describe('audit log details', () => {
  it('explains account changes in Arabic and keeps unknown ones as they are', () => {
    expect(auditDetail(null)).toBeNull();
    expect(auditDetail('role:owner, password')).toBe('صلاحية مالك، كلمة سر جديدة');
    expect(auditDetail('two-step:reset, command-line')).toBe(
      'إلغاء التحقق بخطوتين، من سطر الأوامر',
    );
    expect(auditDetail('something-new')).toBe('something-new');
  });
});
