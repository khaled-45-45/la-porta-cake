/**
 * What an uploaded file really is, read from its bytes on the server: the browser's file
 * type and its measured size are not trusted. Reads only the headers of JPEG, PNG and WebP
 * files, which is enough to know the format and the size; anything else is refused.
 *
 * For JPEG photos the EXIF orientation is applied: phones often store a portrait photo
 * as landscape pixels plus "rotate 90°", and browsers and the image optimizer show it
 * turned, so the width and height the site needs are swapped.
 */

export type ImageType = 'jpeg' | 'png' | 'webp';

export interface ImageInfo {
  type: ImageType;
  mime: `image/${ImageType}`;
  extension: 'jpg' | 'png' | 'webp';
  /** As shown, after the EXIF orientation. */
  width: number;
  height: number;
}

const EXTENSION = { jpeg: 'jpg', png: 'png', webp: 'webp' } as const;

export function readImageInfo(bytes: Uint8Array): ImageInfo | null {
  const size = readPng(bytes) ?? readJpeg(bytes) ?? readWebp(bytes);
  if (!size || size.width <= 0 || size.height <= 0) return null;
  return { ...size, mime: `image/${size.type}`, extension: EXTENSION[size.type] };
}

type Size = { type: ImageType; width: number; height: number };

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

// ---------------------------------------------------------------- PNG

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function readPng(bytes: Uint8Array): Size | null {
  if (bytes.length < 24 || PNG_SIGNATURE.some((b, i) => bytes[i] !== b)) return null;
  // The first chunk is always IHDR: length (4), "IHDR", width (4), height (4).
  if (ascii(bytes, 12, 4) !== 'IHDR') return null;
  const data = view(bytes);
  return { type: 'png', width: data.getUint32(16), height: data.getUint32(20) };
}

// ---------------------------------------------------------------- JPEG

/** Start-of-frame markers, which carry the size (not DHT C4, JPG C8 or DAC CC). */
const SOF = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function readJpeg(bytes: Uint8Array): Size | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  const data = view(bytes);
  let orientation = 1;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1]!;
    if (marker === 0xff) {
      offset += 1; // fill byte
      continue;
    }
    // Markers without a length: TEM and RST0-7. End of image or start of scan before a
    // frame header means there is no size to read.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = data.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) return null;
    const segment = offset + 4;
    if (marker === 0xe1 && length >= 8 && ascii(bytes, segment, 6) === 'Exif\0\0') {
      orientation = readExifOrientation(bytes.subarray(segment + 6, offset + 2 + length)) ?? 1;
    }
    if (SOF.has(marker)) {
      if (length < 7) return null;
      const height = data.getUint16(segment + 1);
      const width = data.getUint16(segment + 3);
      // Orientations 5 to 8 turn the picture a quarter: width and height trade places.
      return orientation >= 5 && orientation <= 8
        ? { type: 'jpeg', width: height, height: width }
        : { type: 'jpeg', width, height };
    }
    offset += 2 + length;
  }
  return null;
}

/** The Orientation tag (0x0112) of the first image directory, or null. */
function readExifOrientation(tiff: Uint8Array): number | null {
  if (tiff.length < 8) return null;
  const order = ascii(tiff, 0, 2);
  if (order !== 'II' && order !== 'MM') return null;
  const little = order === 'II';
  const data = view(tiff);
  if (data.getUint16(2, little) !== 42) return null;
  const directory = data.getUint32(4, little);
  if (directory + 2 > tiff.length) return null;
  const count = data.getUint16(directory, little);
  for (let i = 0; i < count; i++) {
    const entry = directory + 2 + i * 12;
    if (entry + 12 > tiff.length) return null;
    if (data.getUint16(entry, little) === 0x0112) {
      const value = data.getUint16(entry + 8, little);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

// ---------------------------------------------------------------- WebP

function readWebp(bytes: Uint8Array): Size | null {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') {
    return null;
  }
  const data = view(bytes);
  const chunk = ascii(bytes, 12, 4);
  if (chunk === 'VP8 ') {
    // Lossy: a 3-byte frame tag, the start code 9D 01 2A, then 14-bit width and height.
    if (bytes[23] !== 0x9d || bytes[24] !== 0x01 || bytes[25] !== 0x2a) return null;
    return {
      type: 'webp',
      width: data.getUint16(26, true) & 0x3fff,
      height: data.getUint16(28, true) & 0x3fff,
    };
  }
  if (chunk === 'VP8L') {
    // Lossless: signature 0x2F, then width - 1 and height - 1 in 14 bits each.
    if (bytes[20] !== 0x2f) return null;
    const bits = data.getUint32(21, true);
    return { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8X') {
    // Extended: canvas width - 1 and height - 1 in 24 bits each, after 4 bytes of flags.
    const width = (bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16)) + 1;
    const height = (bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16)) + 1;
    return { type: 'webp', width, height };
  }
  return null;
}
