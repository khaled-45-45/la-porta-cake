import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { isLocale } from '@la-porta/domain/locale';

import { ProductView } from '@/components/pages';
import { getRepositories } from '@/lib/data';
import { routes } from '@/lib/routes';
import { pageAlternates } from '@/lib/seo';
import { loadProductPage, productSlugs } from '@/lib/storefront';

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

/**
 * Pages render per request (for the CSP nonce, decision 0014), so a record added later
 * from the dashboard has a page at once (decision 0017); any other slug, including
 * a hidden record's, answers "page not found".
 */
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await productSlugs(getRepositories())).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const data = await loadProductPage(getRepositories(), slug);
  if (!data || !isLocale(locale)) return {};
  const meta = await getTranslations({ locale, namespace: 'Metadata' });
  return {
    title: meta('pageTitle', { page: data.product.name[locale], site: meta('siteName') }),
    alternates: pageAlternates(locale, routes.product(data.product.slug)),
  };
}

/** A product: /ar/products/[slug] and /en/products/[slug]. */
export default async function ProductPage({ params }: PageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const data = await loadProductPage(getRepositories(), slug);
  if (!data) notFound();
  return <ProductView data={data} />;
}
