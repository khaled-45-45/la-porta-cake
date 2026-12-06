import { describe, expect, it } from 'vitest';

import { foreignPhotos } from './photos';

const HOST = 'abc123.public.blob.vercel-storage.com';
const own = `https://${HOST}/products/lotus-cake-1a2b3c4d.jpg`;
const other = 'https://zzz999.public.blob.vercel-storage.com/products/lotus-cake-1a2b3c4d.jpg';

describe('photos from outside the shop', () => {
  it('finds full addresses that are not on the shop Blob host', () => {
    const product = {
      images: [{ src: '/images/products/a.jpg' }, { src: own }, { src: other }],
    };
    expect(foreignPhotos(product, HOST)).toEqual([other]);
    expect(foreignPhotos({ image: { src: 'http://example.com/x.jpg' } }, HOST)).toEqual([
      'http://example.com/x.jpg',
    ]);
    expect(foreignPhotos({ image: { src: 'javascript:alert(1)' } }, HOST)).toEqual([
      'javascript:alert(1)',
    ]);
  });

  it('refuses every full address when no Blob host is set', () => {
    expect(foreignPhotos({ images: [{ src: own }] }, undefined)).toEqual([own]);
    expect(foreignPhotos({ images: [{ src: '/images/products/a.jpg' }] }, undefined)).toEqual([]);
  });

  it('ignores input that is not a record', () => {
    expect(foreignPhotos(null, HOST)).toEqual([]);
    expect(foreignPhotos('src', HOST)).toEqual([]);
  });
});
