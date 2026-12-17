import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { ContactView } from '@/components/pages';
import { getRepositories } from '@/lib/data';
import { loadContactPage } from '@/lib/storefront';
import { routes } from '@/lib/routes';
import { pageAlternates } from '@/lib/seo';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  const [meta, page] = await Promise.all([
    getTranslations({ locale, namespace: 'Metadata' }),
    getTranslations({ locale, namespace: 'Contact' }),
  ]);
  return {
    title: meta('pageTitle', { page: page('title'), site: meta('siteName') }),
    alternates: pageAlternates(locale, routes.contact),
  };
}

/** Contact: /ar/contact and /en/contact. */
export default async function ContactPage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const data = await loadContactPage(getRepositories());
  return <ContactView data={data} />;
}
