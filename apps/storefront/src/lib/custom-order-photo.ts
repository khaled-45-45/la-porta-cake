import 'server-only';

import { createHash, randomBytes } from 'node:crypto';

import { parsePhotoHost } from '@la-porta/domain/photo-host';

import { cloudflareRequest } from './cloudflare';
import { onCloudflare } from './platform';

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const MIN_SIDE = 200;
const MAX_SIDE = 10_000;
const CACHE_CONTROL = 'public, max-age=2592000, immutable';

export type CustomOrderPhotoResult =
  | { ok: true; url: string }
  | { ok: false; code: 'too-large' | 'invalid-type' | 'too-small' | 'unavailable' | 'failed' };

type ImageType = 'jpeg' | 'png' | 'webp';
const EXTENSION: Record<ImageType, 'jpg' | 'png' | 'webp'> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
};

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

function readPng(bytes: Uint8Array): { type: ImageType; width: number; height: number } | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || sig.some((b, i) => bytes[i] !== b)) return null;
  if (ascii(bytes, 12, 4) !== 'IHDR') return null;
  const data = view(bytes);
  return { type: 'png', width: data.getUint32(16), height: data.getUint32(20) };
}

const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function readJpeg(bytes: Uint8Array): { type: ImageType; width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  const data = view(bytes);
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1]!;
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = data.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) return null;
    if (SOF.has(marker)) {
      if (length < 7) return null;
      return {
        type: 'jpeg',
        width: data.getUint16(offset + 5),
        height: data.getUint16(offset + 7),
      };
    }
    offset += 2 + length;
  }
  return null;
}

function readWebp(bytes: Uint8Array): { type: ImageType; width: number; height: number } | null {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') {
    return null;
  }
  const data = view(bytes);
  const chunk = ascii(bytes, 12, 4);
  if (chunk === 'VP8 ' && ascii(bytes, 23, 3) === '\x9d\x01\x2a') {
    return {
      type: 'webp',
      width: data.getUint16(26, true) & 0x3fff,
      height: data.getUint16(28, true) & 0x3fff,
    };
  }
  if (chunk === 'VP8L' && bytes[20] === 0x2f) {
    const bits = data.getUint32(21, true);
    return { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    const w = 1 + (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16));
    const h = 1 + (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16));
    return { type: 'webp', width: w, height: h };
  }
  return null;
}

function readImageInfo(bytes: Uint8Array) {
  const info = readPng(bytes) ?? readJpeg(bytes) ?? readWebp(bytes);
  if (!info || info.width <= 0 || info.height <= 0) return null;
  return {
    ...info,
    mime: `image/${info.type}`,
    extension: EXTENSION[info.type],
  };
}

/**
 * Validates a customer's reference photo from its bytes and uploads it to the shop's
 * R2 bucket (`PHOTOS` binding) under `custom-orders/<date>/<random>.<ext>`.
 */
export async function uploadCustomOrderPhoto(file: File): Promise<CustomOrderPhotoResult> {
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, code: 'too-large' };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = readImageInfo(bytes);
  if (!image) return { ok: false, code: 'invalid-type' };
  if (image.width < MIN_SIDE || image.height < MIN_SIDE) return { ok: false, code: 'too-small' };
  if (image.width > MAX_SIDE || image.height > MAX_SIDE) return { ok: false, code: 'too-large' };

  const host = parsePhotoHost(process.env.PHOTOS_PUBLIC_HOST);
  if (!host || !onCloudflare()) return { ok: false, code: 'unavailable' };

  const bucket = cloudflareRequest().env.PHOTOS;
  if (!bucket) return { ok: false, code: 'unavailable' };

  const day = new Date().toISOString().slice(0, 10);
  const key = `custom-orders/${day}/${randomBytes(8).toString('hex')}.${image.extension}`;

  try {
    await bucket.put(key, bytes, {
      httpMetadata: { contentType: image.mime, cacheControl: CACHE_CONTROL },
      sha256: createHash('sha256').update(bytes).digest('hex'),
    });
  } catch (error) {
    console.error(error);
    return { ok: false, code: 'failed' };
  }

  return { ok: true, url: `https://${host}/${key}` };
}
