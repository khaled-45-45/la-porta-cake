// @vitest-environment node
import { invalidRecordPath } from './record-path';

describe('record addresses', () => {
  it('lets valid slugs and other paths through', () => {
    expect(invalidRecordPath('/ar/products/kitkat-cake')).toBeNull();
    expect(invalidRecordPath('/en/our-work/class-of-2026-graduation-cake/')).toBeNull();
    expect(invalidRecordPath('/ar/shop/flavour-cakes')).toBeNull();
    expect(invalidRecordPath('/ar/shop')).toBeNull();
    expect(invalidRecordPath('/ar/custom-order')).toBeNull();
  });

  it('sends anything that is not a lowercase slug to the localized 404', () => {
    expect(invalidRecordPath('/ar/products/KITKAT-CAKE')).toBe('ar');
    expect(invalidRecordPath('/en/our-work/Space-Cake')).toBe('en');
    expect(invalidRecordPath('/en/shop/flavour_cakes')).toBe('en');
    expect(invalidRecordPath('/ar/products/%E0%A4%A')).toBe('ar');
    expect(invalidRecordPath('/ar/products/%3Cscript%3E')).toBe('ar');
  });
});
