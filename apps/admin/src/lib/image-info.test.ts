import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { readImageInfo } from './image-info';

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part,
    ),
  );
const u16be = (n: number) => [n >> 8, n & 255];
const u16le = (n: number) => [n & 255, n >> 8];
const u32be = (n: number) => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];

const png = (width: number, height: number) =>
  bytes(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    u32be(13),
    'IHDR',
    u32be(width),
    u32be(height),
    [8, 2, 0, 0, 0],
  );

function jpeg(width: number, height: number, orientation?: number) {
  const exif =
    orientation === undefined
      ? []
      : (() => {
          // Big-endian TIFF with one entry: Orientation (0x0112), SHORT, count 1.
          const tiff = [
            ...bytes('MM'),
            ...u16be(42),
            ...u32be(8),
            ...u16be(1),
            ...u16be(0x0112),
            ...u16be(3),
            ...u32be(1),
            ...u16be(orientation),
            0,
            0,
            ...u32be(0),
          ];
          return [0xff, 0xe1, ...u16be(2 + 6 + tiff.length), ...bytes('Exif\0\0'), ...tiff];
        })();
  const sof = [0xff, 0xc2, ...u16be(11), 8, ...u16be(height), ...u16be(width), 1, 1, 0x11, 0];
  return bytes([0xff, 0xd8], exif, sof, [0xff, 0xd9]);
}

describe('reading uploaded images', () => {
  it('reads PNG sizes', () => {
    expect(readImageInfo(png(1200, 900))).toEqual({
      type: 'png',
      mime: 'image/png',
      extension: 'png',
      width: 1200,
      height: 900,
    });
  });

  it('reads JPEG sizes and turns them for EXIF orientations 5 to 8', () => {
    expect(readImageInfo(jpeg(4000, 3000))).toMatchObject({
      type: 'jpeg',
      width: 4000,
      height: 3000,
    });
    expect(readImageInfo(jpeg(4000, 3000, 1))).toMatchObject({ width: 4000, height: 3000 });
    expect(readImageInfo(jpeg(4000, 3000, 3))).toMatchObject({ width: 4000, height: 3000 });
    expect(readImageInfo(jpeg(4000, 3000, 6))).toMatchObject({ width: 3000, height: 4000 });
    expect(readImageInfo(jpeg(4000, 3000, 8))).toMatchObject({ width: 3000, height: 4000 });
  });

  it('reads the three kinds of WebP', () => {
    const riff = (chunk: string, body: number[]) =>
      bytes('RIFF', [0, 0, 0, 0], 'WEBP', chunk, [0, 0, 0, 0], body, new Array(16).fill(0));
    // Lossy: frame tag, start code, 14-bit sizes.
    expect(
      readImageInfo(riff('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...u16le(800), ...u16le(600)])),
    ).toEqual(
      expect.objectContaining({ type: 'webp', mime: 'image/webp', width: 800, height: 600 }),
    );
    // Lossless: width - 1 and height - 1 packed in 14 bits each.
    const packed = (800 - 1) | ((600 - 1) << 14);
    expect(
      readImageInfo(
        riff('VP8L', [
          0x2f,
          packed & 255,
          (packed >> 8) & 255,
          (packed >> 16) & 255,
          packed >>> 24,
        ]),
      ),
    ).toMatchObject({ width: 800, height: 600 });
    // Extended: 24-bit canvas sizes minus one.
    expect(
      readImageInfo(
        riff('VP8X', [
          0,
          0,
          0,
          0,
          (5000 - 1) & 255,
          (5000 - 1) >> 8,
          0,
          (300 - 1) & 255,
          (300 - 1) >> 8,
          0,
        ]),
      ),
    ).toMatchObject({ width: 5000, height: 300 });
  });

  it('refuses anything that is not one of the three formats, whatever its name says', () => {
    expect(readImageInfo(bytes('<html><script>alert(1)</script></html>'))).toBeNull();
    expect(readImageInfo(bytes('GIF89a', new Array(20).fill(1)))).toBeNull();
    expect(readImageInfo(bytes('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(readImageInfo(new Uint8Array())).toBeNull();
    // Cut short before the size.
    expect(readImageInfo(png(10, 10).subarray(0, 20))).toBeNull();
    expect(readImageInfo(jpeg(10, 10).subarray(0, 8))).toBeNull();
    // A JPEG whose scan starts before any frame header.
    expect(readImageInfo(bytes([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBeNull();
    // Zero sizes.
    expect(readImageInfo(png(0, 10))).toBeNull();
  });

  it('agrees with the sizes recorded for every photo in the repository', () => {
    const content = (name: string) =>
      JSON.parse(
        readFileSync(
          fileURLToPath(new URL(`../../../storefront/src/content/${name}`, import.meta.url)),
          'utf8',
        ),
      ) as unknown[];
    const images = [
      ...(content('designs.json') as { image: Photo }[]).map((d) => d.image),
      ...(content('products.json') as { images: Photo[] }[]).flatMap((p) => p.images),
    ].filter((image) => image.src.startsWith('/images/'));
    let checked = 0;
    for (const image of images) {
      const file = fileURLToPath(
        new URL(`../../../storefront/public${image.src}`, import.meta.url),
      );
      if (!existsSync(file)) continue;
      expect(readImageInfo(readFileSync(file)), image.src).toMatchObject({
        type: 'jpeg',
        width: image.width,
        height: image.height,
      });
      checked++;
    }
    expect(checked).toBeGreaterThan(10);
  });
});

interface Photo {
  src: string;
  width: number;
  height: number;
}
