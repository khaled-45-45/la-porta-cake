import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';

import { HomeView } from '@/components/pages';
import { getRepositories } from '@/lib/data';
import { routes } from '@/lib/routes';
import { pageAlternates } from '@/lib/seo';
import { loadHome } from '@/lib/storefront';

interface PageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  // The title and description come from the layout.
  return { alternates: pageAlternates(locale, routes.home) };
}

/** The home page: /ar and /en. */
export default async function HomePage({ params }: PageProps) {
  const { locale } = await params;
  setRequestLocale(locale);
  const data = await loadHome(getRepositories());
  return <HomeView data={data} />;
}
