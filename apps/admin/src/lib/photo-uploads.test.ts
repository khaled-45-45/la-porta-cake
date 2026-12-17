import { createHash } from 'node:crypto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PhotoBucket } from './cloudflare';

const runtime = vi.hoisted(() => ({ cloudflare: false, bucket: undefined as unknown }));
vi.mock('./platform', () => ({ onCloudflare: () => runtime.cloudflare }));
vi.mock('./cloudflare', () => ({
  cloudflareRequest: () => ({ env: { PHOTOS: runtime.bucket }, ctx: {} }),
}));

const { photoUploads } = await import('./photo-uploads');

const r2Key = {
  R2_ACCOUNT_ID: 'd4be95008ac6a04916e5e8f8460e494c',
  R2_ACCESS_KEY_ID: 'a'.repeat(32),
  R2_SECRET_ACCESS_KEY: 'b'.repeat(64),
  R2_BUCKET: 'laporta-photos',
};
const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

afterEach(() => {
  vi.unstubAllEnvs();
  runtime.cloudflare = false;
  runtime.bucket = undefined;
});

function settings(values: Record<string, string>) {
  vi.stubEnv('DATABASE_URL', 'postgres://x');
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
}

describe('photo uploads', () => {
  it('need the public host and the R2 access key under Node.js', () => {
    settings(r2Key);
    expect(photoUploads()).toBeUndefined();
    settings({ PHOTOS_PUBLIC_HOST: 'images.laportacake.com' });
    expect(photoUploads()?.host).toBe('images.laportacake.com');
  });

  it('are off under Node.js without the access key', () => {
    settings({ PHOTOS_PUBLIC_HOST: 'images.laportacake.com' });
    expect(photoUploads()).toBeUndefined();
  });

  it('write through the bucket binding on Cloudflare, without an access key', async () => {
    runtime.cloudflare = true;
    const put = vi.fn<PhotoBucket['put']>(async () => ({}));
    settings({ PHOTOS_PUBLIC_HOST: 'images.laportacake.com' });
    expect(photoUploads()).toBeUndefined();

    runtime.bucket = { put } satisfies PhotoBucket;
    const uploads = photoUploads();
    expect(uploads?.host).toBe('images.laportacake.com');
    await uploads?.put('products/a-1a2b3c4d.jpg', bytes, 'image/jpeg', AbortSignal.timeout(1000));
    expect(put).toHaveBeenCalledWith('products/a-1a2b3c4d.jpg', bytes, {
      httpMetadata: {
        contentType: 'image/jpeg',
        cacheControl: 'public, max-age=31536000, immutable',
      },
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  });

  it('stay off on Cloudflare without the public host', () => {
    runtime.cloudflare = true;
    runtime.bucket = { put: async () => ({}) } satisfies PhotoBucket;
    settings({});
    expect(photoUploads()).toBeUndefined();
  });
});
