import { createHash } from 'node:crypto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { putPhoto } from './photo-store';

const store = {
  accountId: 'd4be95008ac6a04916e5e8f8460e494c',
  accessKeyId: 'AKIDEXAMPLE0000000000000000000000',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  bucket: 'laporta-photos',
};
const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubFetch(response: Response) {
  const requests: Request[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      requests.push(request);
      return response.clone();
    }),
  );
  return requests;
}

describe('the R2 photo store', () => {
  it('sends a signed PUT to the bucket on the account host', async () => {
    const requests = stubFetch(new Response('', { status: 200 }));
    await putPhoto(store, 'products/lotus-cake-1a2b3c4d.jpg', bytes, 'image/jpeg');

    expect(requests).toHaveLength(1);
    const [request] = requests as [Request];
    expect(request.method).toBe('PUT');
    expect(request.url).toBe(
      'https://d4be95008ac6a04916e5e8f8460e494c.r2.cloudflarestorage.com/laporta-photos/products/lotus-cake-1a2b3c4d.jpg',
    );
    expect(request.headers.get('content-type')).toBe('image/jpeg');
    expect(request.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(request.headers.get('x-amz-content-sha256')).toBe(
      createHash('sha256').update(bytes).digest('hex'),
    );
    const authorization = request.headers.get('authorization') ?? '';
    expect(authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE0+\/\d{8}\/auto\/s3\/aws4_request, SignedHeaders=[a-z0-9;-]+, Signature=[0-9a-f]{64}$/,
    );
    expect(authorization).toContain('x-amz-content-sha256');
    // The secret signs the request; it is never sent.
    expect(JSON.stringify([...request.headers])).not.toContain(store.secretAccessKey);
    expect(new Uint8Array(await request.arrayBuffer())).toEqual(bytes);
  });

  it('throws with R2’s error code when the photo is refused', async () => {
    stubFetch(
      new Response('<Error><Code>AccessDenied</Code><Message>Access Denied</Message></Error>', {
        status: 403,
      }),
    );
    await expect(putPhoto(store, 'designs/a-1a2b3c4d.png', bytes, 'image/png')).rejects.toThrow(
      'R2 refused the photo: 403 AccessDenied',
    );
  });
});
