import type { MetadataRoute } from 'next';

import { isIndexedRequest, SITE_ORIGIN } from '@/lib/seo';

/**
 * /robots.txt (decision 0021). Answered per request: on the shop's own address crawlers
 * may read everything and are pointed to the sitemap; on any other address (the Netlify
 * address, deploy previews, a local server) they may read nothing.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!(await isIndexedRequest())) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
