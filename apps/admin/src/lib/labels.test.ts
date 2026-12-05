import { describe, expect, it } from 'vitest';

import { readAdminEnv } from './env';
import { photoSrc } from './labels';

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
    });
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
