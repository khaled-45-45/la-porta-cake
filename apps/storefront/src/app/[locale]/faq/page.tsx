import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { FaqView } from '@/components/pages';
import { getRepositories } from '@/lib/data';
import { loadFaqPage } from '@/lib/storefront';
import { routes } from '@/lib/routes';
import { pageAlternates } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const [meta, page] = await Promise.all([
    getTranslations({ locale, namespace: 'Metadata' }),
    getTranslations({ locale, namespace: 'Faq' }),
  ]);
  return {
    title: meta('pageTitle', { page: page('title'), site: meta('siteName') }),
    alternates: pageAlternates(locale, routes.faq),
  };
}

/** Ordering and FAQ: /ar/faq and /en/faq. */
export default async function FaqPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const data = await loadFaqPage(getRepositories());
  return <FaqView data={data} />;
}
