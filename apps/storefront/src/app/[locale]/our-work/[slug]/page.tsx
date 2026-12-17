import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { isLocale } from '@la-porta/domain/locale';

import { DesignView } from '@/components/pages';
import { getRepositories } from '@/lib/data';
import { routes } from '@/lib/routes';
import { pageAlternates } from '@/lib/seo';
import { designSlugs, loadDesignPage } from '@/lib/storefront';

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
  return (await designSlugs(getRepositories())).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const data = await loadDesignPage(getRepositories(), slug);
  if (!data || !isLocale(locale)) return {};
  const meta = await getTranslations({ locale, namespace: 'Metadata' });
  return {
    title: meta('pageTitle', { page: data.design.title[locale], site: meta('siteName') }),
    alternates: pageAlternates(locale, routes.design(data.design.slug)),
  };
}

/** A design from the gallery: /ar/our-work/[slug] and /en/our-work/[slug]. */
export default async function DesignPage({ params }: PageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const data = await loadDesignPage(getRepositories(), slug);
  if (!data) notFound();
  return <DesignView data={data} />;
}
