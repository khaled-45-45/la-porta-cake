import { describe, expect, it } from 'vitest';

import { readAdminEnv } from './env';
import { auditDetail, photoSrc } from './labels';

describe('photo addresses', () => {
  it('serves repository photos from the storefront and keeps uploaded ones', () => {
    expect(photoSrc('/images/products/a.jpg', 'http://localhost:3000')).toBe(
      'http://localhost:3000/images/products/a.jpg',
    );
    const uploaded = 'https://images.laportacake.com/products/a-1234abcd.jpg';
    expect(photoSrc(uploaded, 'http://localhost:3000')).toBe(uploaded);
  });
});

describe('dashboard settings', () => {
  it('requires a database and defaults the storefront to localhost:3000', () => {
    expect(() => readAdminEnv({})).toThrow(/DATABASE_URL/);
    expect(readAdminEnv({ DATABASE_URL: 'postgres://x' })).toMatchObject({
      storefrontUrl: 'http://localhost:3000',
      revalidateSecret: undefined,
      photoStore: undefined,
      photoHost: undefined,
    });
  });

  it('takes the database from Hyperdrive on Cloudflare', () => {
    expect(readAdminEnv({}, true).databaseUrl).toBeUndefined();
    expect(readAdminEnv({ DATABASE_URL: 'postgres://x' }, true).databaseUrl).toBe('postgres://x');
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

  it('reads the R2 bucket and its public host', () => {
    const base = {
      DATABASE_URL: 'postgres://x',
      R2_ACCOUNT_ID: 'D4BE95008AC6A04916E5E8F8460E494C',
      R2_ACCESS_KEY_ID: 'a'.repeat(32),
      R2_SECRET_ACCESS_KEY: 'b'.repeat(64),
      R2_BUCKET: 'laporta-photos',
    };
    expect(readAdminEnv(base).photoHost).toBeUndefined();
    expect(
      readAdminEnv({ ...base, PHOTOS_PUBLIC_HOST: 'https://Images.LaportaCake.com/' }),
    ).toMatchObject({
      photoHost: 'images.laportacake.com',
      photoStore: { accountId: 'd4be95008ac6a04916e5e8f8460e494c', bucket: 'laporta-photos' },
    });
    for (const host of ['images.laportacake.com/photos', '127.0.0.1', 'localhost', 'a.b:8080']) {
      expect(() => readAdminEnv({ ...base, PHOTOS_PUBLIC_HOST: host })).toThrow(
        /PHOTOS_PUBLIC_HOST/,
      );
    }
  });

  it('refuses half-set or malformed R2 settings without showing their values', () => {
    const secret = 's3cr3t-'.repeat(10);
    const base = { DATABASE_URL: 'postgres://x', R2_SECRET_ACCESS_KEY: secret };
    expect(() => readAdminEnv(base)).toThrow(/missing: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_BUCKET/);
    const full = {
      ...base,
      R2_ACCOUNT_ID: 'd4be95008ac6a04916e5e8f8460e494c',
      R2_ACCESS_KEY_ID: 'a'.repeat(32),
      R2_BUCKET: 'laporta-photos',
    };
    expect(() => readAdminEnv({ ...full, R2_ACCOUNT_ID: 'evil.example.com/x' })).toThrow(
      /R2_ACCOUNT_ID/,
    );
    expect(() => readAdminEnv({ ...full, R2_BUCKET: 'Bad_Bucket' })).toThrow(/R2_BUCKET/);
    expect(() => readAdminEnv({ ...full, R2_SECRET_ACCESS_KEY: 'has space in it ok?' })).toThrow(
      /R2_SECRET_ACCESS_KEY/,
    );
    try {
      readAdminEnv({ ...full, R2_ACCESS_KEY_ID: secret + ' x' });
    } catch (error) {
      expect(String(error)).not.toContain('s3cr3t');
    }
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
