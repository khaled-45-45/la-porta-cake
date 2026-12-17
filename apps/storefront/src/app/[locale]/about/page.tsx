import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { AboutView } from '@/components/pages';
import { getRepositories } from '@/lib/data';
import { loadAboutPage } from '@/lib/storefront';
import { routes } from '@/lib/routes';
import { pageAlternates } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const [meta, page] = await Promise.all([
    getTranslations({ locale, namespace: 'Metadata' }),
    getTranslations({ locale, namespace: 'About' }),
  ]);
  return {
    title: meta('pageTitle', { page: page('title'), site: meta('siteName') }),
    alternates: pageAlternates(locale, routes.about),
  };
}

/** About: /ar/about and /en/about. */
export default async function AboutPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const data = await loadAboutPage(getRepositories());
  return <AboutView data={data} />;
}
