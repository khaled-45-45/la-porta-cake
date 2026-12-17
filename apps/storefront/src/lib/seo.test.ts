// @vitest-environment node
import type { ContentBundle } from '@la-porta/domain';
import { createInMemoryRepositories } from '@la-porta/domain';

import { design, flavourCakes, product, settings, sweets } from '@/test/fixtures';

import { isIndexedHost, localizedPath, pageAlternates, SITE_ORIGIN, sitemapEntries } from './seo';

describe('isIndexedHost (decision 0021)', () => {
  it('lets search engines index the shop’s own address only', () => {
    expect(SITE_ORIGIN).toBe('https://laportacake.com');
    expect(isIndexedHost('laportacake.com')).toBe(true);
    expect(isIndexedHost('LaPortaCake.com')).toBe(true);
  });

  it('keeps the Netlify address, previews, local servers and look-alikes out', () => {
    for (const host of [
      'www.laportacake.com',
      'admin.laportacake.com',
      'laportacake.netlify.app',
      'deploy-preview-12--laportacake.netlify.app',
      'laportacake.com.example.net',
      'laportacake.com:8080',
      'localhost:3000',
      '127.0.0.1:3107',
      '',
      null,
      undefined,
    ]) {
      expect(isIndexedHost(host), String(host)).toBe(false);
    }
  });
});

describe('canonical links', () => {
  it('add the language prefix, with the home page at /ar and /en', () => {
    expect(localizedPath('ar', '/')).toBe('/ar');
    expect(localizedPath('en', '/shop')).toBe('/en/shop');
    expect(pageAlternates('en', '/products/kitkat-cake')).toEqual({
      canonical: '/en/products/kitkat-cake',
    });
  });
});

describe('sitemapEntries', () => {
  const bundle: ContentBundle = {
    categories: [flavourCakes, sweets],
    products: [
      product({ id: 'kitkat-cake', slug: 'kitkat-cake' }),
      product({ id: 'hidden-cake', slug: 'hidden-cake', isActive: false }),
    ],
    occasions: [],
    designs: [
      design({ id: 'rose', slug: 'rose' }),
      design({ id: 'hidden-design', slug: 'hidden-design', isPublished: false }),
    ],
    faq: [],
    settings,
  };

  it('lists every public page in both languages on the shop’s address', async () => {
    const entries = await sitemapEntries(createInMemoryRepositories(bundle));
    const paths = entries.map((entry) => entry.url.replace(SITE_ORIGIN, ''));
    expect(paths).toEqual([
      '/ar',
      '/en',
      '/ar/shop',
      '/en/shop',
      '/ar/shop/flavour-cakes',
      '/en/shop/flavour-cakes',
      '/ar/shop/sweets',
      '/en/shop/sweets',
      '/ar/products/kitkat-cake',
      '/en/products/kitkat-cake',
      '/ar/our-work',
      '/en/our-work',
      '/ar/our-work/rose',
      '/en/our-work/rose',
      '/ar/custom-order',
      '/en/custom-order',
      '/ar/about',
      '/en/about',
      '/ar/faq',
      '/en/faq',
      '/ar/contact',
      '/en/contact',
    ]);
    expect(entries.every((entry) => entry.url.startsWith(`${SITE_ORIGIN}/`))).toBe(true);
  });

  it('names the other language of each page', async () => {
    const entries = await sitemapEntries(createInMemoryRepositories(bundle));
    const english = entries.find((entry) => entry.url === `${SITE_ORIGIN}/en/products/kitkat-cake`);
    expect(english?.alternates?.languages).toEqual({
      ar: `${SITE_ORIGIN}/ar/products/kitkat-cake`,
      en: `${SITE_ORIGIN}/en/products/kitkat-cake`,
    });
  });

  it('leaves out hidden products and designs', async () => {
    const urls = (await sitemapEntries(createInMemoryRepositories(bundle))).map((e) => e.url);
    expect(urls.some((url) => url.includes('hidden'))).toBe(false);
  });
});
