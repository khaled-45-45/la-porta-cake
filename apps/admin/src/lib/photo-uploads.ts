import 'server-only';

import { cloudflareRequest } from './cloudflare';
import { readAdminEnv } from './env';
import { onCloudflare } from './platform';
import { putPhoto, putPhotoInBucket } from './photo-store';

export interface PhotoUploads {
  /** The photo store's public host: an uploaded photo is at https://<host>/<key>. */
  host: string;
  /** Stores one photo under `key`; throws when the store refuses it. */
  put(
    key: string,
    bytes: Uint8Array<ArrayBuffer>,
    contentType: string,
    signal: AbortSignal,
  ): Promise<void>;
}

/**
 * Where uploaded photos go (decision 0023), or undefined while uploads are off. They need
 * the bucket's public host (PHOTOS_PUBLIC_HOST) and a way to write to the bucket: on
 * Cloudflare the Worker's PHOTOS binding (decision 0024), elsewhere the R2_* access key.
 */
export function photoUploads(): PhotoUploads | undefined {
  const { photoStore, photoHost } = readAdminEnv();
  if (!photoHost) return undefined;
  if (onCloudflare()) {
    const bucket = cloudflareRequest().env.PHOTOS;
    if (!bucket) return undefined;
    return {
      host: photoHost,
      put: (key, bytes, type) => putPhotoInBucket(bucket, key, bytes, type),
    };
  }
  if (!photoStore) return undefined;
  return {
    host: photoHost,
    put: (key, bytes, type, signal) => putPhoto(photoStore, key, bytes, type, signal),
  };
}
