import { describe, expect, it } from 'vitest';

import { foreignPhotos } from './photos';

const HOST = 'images.laportacake.com';
const own = `https://${HOST}/products/lotus-cake-1a2b3c4d.jpg`;
const other = 'https://images.example.com/products/lotus-cake-1a2b3c4d.jpg';

describe('photos from outside the shop', () => {
  it('finds full addresses that are not on the shop photo host', () => {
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
    // Same host name, but another port or a user part: not the shop's address.
    for (const src of [
      `https://${HOST}:8443/products/a-1a2b3c4d.jpg`,
      `https://x@${HOST}/products/a-1a2b3c4d.jpg`,
    ]) {
      expect(foreignPhotos({ image: { src } }, HOST)).toEqual([src]);
    }
  });

  it('refuses every full address when no photo host is set', () => {
    expect(foreignPhotos({ images: [{ src: own }] }, undefined)).toEqual([own]);
    expect(foreignPhotos({ images: [{ src: '/images/products/a.jpg' }] }, undefined)).toEqual([]);
  });

  it('ignores input that is not a record', () => {
    expect(foreignPhotos(null, HOST)).toEqual([]);
    expect(foreignPhotos('src', HOST)).toEqual([]);
  });
});
