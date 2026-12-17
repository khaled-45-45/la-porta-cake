import 'server-only';

import { createHash } from 'node:crypto';

import { AwsClient } from 'aws4fetch';

import type { PhotoBucket } from './cloudflare';
import type { PhotoStore } from './photo-settings';

/** Uploaded names never repeat (random suffix), so browsers and Cloudflare keep them a year. */
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

/**
 * Writes one photo to the shop's R2 bucket (decision 0023) under `key`, such as
 * `products/lotus-cake-1a2b3c4d.jpg`. Resolves once R2 has stored it; throws otherwise.
 *
 * The request is signed (AWS Signature V4) with the bucket's own access key, and carries
 * the photo's SHA-256, so R2 refuses a file that changed on the way.
 */
export async function putPhoto(
  store: PhotoStore,
  key: string,
  bytes: Uint8Array<ArrayBuffer>,
  contentType: string,
  signal?: AbortSignal,
): Promise<void> {
  const client = new AwsClient({
    accessKeyId: store.accessKeyId,
    secretAccessKey: store.secretAccessKey,
    service: 's3',
    region: 'auto',
    // R2 answers busy (429) or server errors rarely; two quick retries, then give up.
    retries: 2,
  });
  const url = `https://${store.accountId}.r2.cloudflarestorage.com/${store.bucket}/${key}`;
  const response = await client.fetch(url, {
    method: 'PUT',
    body: bytes,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': CACHE_CONTROL,
      'X-Amz-Content-Sha256': createHash('sha256').update(bytes).digest('hex'),
    },
    signal,
  });
  // Read the answer so the connection is freed; R2's error body names the reason
  // (for example SignatureDoesNotMatch or AccessDenied) and never holds the key.
  const detail = await response.text().catch(() => '');
  if (!response.ok) {
    const code = /<Code>([^<]{1,80})<\/Code>/.exec(detail)?.[1] ?? 'no code';
    throw new Error(`R2 refused the photo: ${response.status} ${code}`);
  }
}

/**
 * The same, on Cloudflare (decision 0024): through the Worker's binding to the bucket, so
 * no access key is needed. R2 checks the photo's SHA-256 here too.
 */
export async function putPhotoInBucket(
  bucket: PhotoBucket,
  key: string,
  bytes: Uint8Array<ArrayBuffer>,
  contentType: string,
): Promise<void> {
  await bucket.put(key, bytes, {
    httpMetadata: { contentType, cacheControl: CACHE_CONTROL },
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
}
