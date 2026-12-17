import type { MetadataRoute } from 'next';
import { connection } from 'next/server';

import { getRepositories } from '@/lib/data';
import { sitemapEntries } from '@/lib/seo';

/**
 * /sitemap.xml (decision 0021): every public page in Arabic and English on
 * https://laportacake.com. Built per request from the same data as the pages, so a product
 * or design added or hidden in the dashboard is listed or dropped at once.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  return sitemapEntries(getRepositories());
}
