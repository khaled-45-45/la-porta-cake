import 'server-only';

import type { Metadata, MetadataRoute } from 'next';
import { headers } from 'next/headers';

import type { Repositories } from '@la-porta/domain';
import { type Locale, LOCALES } from '@la-porta/domain/locale';

import { routes } from './routes';
import { categorySlugs, designSlugs, productSlugs } from './storefront';

/**
 * Search engines (decision 0021).
 *
 * The shop's one public address. Canonical links and the sitemap always point here,
 * whichever address served the page.
 */
export const SITE_ORIGIN = 'https://laportacake.com';

const SITE_HOST = new URL(SITE_ORIGIN).host;

/**
 * Whether search engines may index a response: only one served on the shop's own address.
 * The Netlify address, deploy previews and local servers answer `noindex` and a robots.txt
 * that disallows everything, with no host setting to forget. www.laportacake.com is
 * redirected to the bare domain by the host and never reaches the app.
 */
export function isIndexedHost(host: string | null | undefined): boolean {
  return host?.trim().toLowerCase() === SITE_HOST;
}

/** Whether this request came in on the shop's own address (see isIndexedHost). */
export async function isIndexedRequest(): Promise<boolean> {
  return isIndexedHost((await headers()).get('host'));
}

/** A site path (from `routes`) with its language prefix: `/` becomes `/ar`. */
export function localizedPath(locale: string, path: string): string {
  return path === routes.home ? `/${locale}` : `/${locale}${path}`;
}

/**
 * The canonical link of a page in one language, relative to the layout's `metadataBase`
 * (SITE_ORIGIN). Query strings such as the shop filters are left out on purpose.
 * The language alternates (hreflang) are sent by next-intl as a `Link` header.
 */
export function pageAlternates(locale: string, path: string): Metadata['alternates'] {
  return { canonical: localizedPath(locale, path) };
}

/**
 * Every public page in both languages, with each page's other language as an alternate.
 * Hidden products and designs are left out, as they are from the pages themselves.
 */
export async function sitemapEntries(repositories: Repositories): Promise<MetadataRoute.Sitemap> {
  const [categories, products, designs] = await Promise.all([
    categorySlugs(repositories),
    productSlugs(repositories),
    designSlugs(repositories),
  ]);
  const paths = [
    routes.home,
    routes.shop,
    ...categories.map(routes.category),
    ...products.map(routes.product),
    routes.ourWork,
    ...designs.map(routes.design),
    routes.customOrder,
    routes.about,
    routes.faq,
    routes.contact,
  ];
  const url = (locale: Locale, path: string) => SITE_ORIGIN + localizedPath(locale, path);
  return paths.flatMap((path) =>
    LOCALES.map((locale) => ({
      url: url(locale, path),
      alternates: {
        languages: Object.fromEntries(LOCALES.map((other) => [other, url(other, path)])),
      },
    })),
  );
}
