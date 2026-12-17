import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';

import { directionFor } from '@la-porta/domain/locale';

import { SiteCrown, SiteFooter, SiteHeader } from '@/components/site';
import { SkipLink } from '@/components/ui';
import { fontVariables } from '@/fonts';
import { routing } from '@/i18n/routing';
import { getRepositories } from '@/lib/data';
import { isIndexedRequest, SITE_ORIGIN } from '@/lib/seo';
import { parseTheme, THEME_COOKIE } from '@/lib/theme';

import '../globals.css';

interface LocaleLayoutProps {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

/** The two languages. Pages render per request (see below); other values answer 404. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LocaleLayoutProps): Promise<Metadata> {
  const { locale } = await params;
  const [t, indexed] = await Promise.all([
    getTranslations({ locale, namespace: 'Metadata' }),
    isIndexedRequest(),
  ]);
  return {
    // Canonical links are relative to the shop's own address (decision 0021).
    metadataBase: new URL(SITE_ORIGIN),
    title: t('siteName'),
    description: t('description'),
    // Indexed only on https://laportacake.com, never on the Netlify address, a deploy
    // preview or a local server (decision 0021).
    robots: indexed ? { index: true, follow: true } : { index: false, follow: false },
    // The picture WhatsApp, Facebook and others show when a link to the shop is shared:
    // the shop's logo (decision 0022). The tab and home-screen icons are files in app/.
    openGraph: {
      siteName: t('siteName'),
      images: [{ url: '/images/brand/share.jpg', width: 1200, height: 630, alt: t('siteName') }],
    },
  };
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  // Render every page per request: the Content Security Policy nonce is new for each
  // response (proxy.ts, decision 0014), and a page built ahead of time could not carry it.
  await connection();

  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Lets server components read the locale without request headers.
  setRequestLocale(locale);

  const repositories = getRepositories();
  const [settings, categories, cookieStore] = await Promise.all([
    repositories.site.getSettings(),
    repositories.catalog.listCategories(),
    cookies(),
  ]);
  // The visitor's day or night choice (decisions 0016, 0019). Without one, night shows.
  const theme = parseTheme(cookieStore.get(THEME_COOKIE)?.value);

  return (
    <html
      lang={locale}
      dir={directionFor(locale)}
      data-theme={theme ?? undefined}
      className={fontVariables}
    >
      <body className="flex min-h-screen flex-col bg-cream text-ink antialiased">
        <NextIntlClientProvider>
          <SkipLink />
          <SiteCrown />
          <SiteHeader whatsappUrl={settings.whatsapp.url} theme={theme} />
          {children}
          <SiteFooter settings={settings} categories={categories} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
