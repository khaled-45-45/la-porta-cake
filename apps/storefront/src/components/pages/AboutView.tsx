import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { WhatsAppIcon } from '@/components/icons';
import { Breadcrumbs } from '@/components/shared';
import { useOpeningHoursLines } from '@/components/site';
import { Button, Container, TextLink } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { routes } from '@/lib/routes';
import type { AboutPageData } from '@/lib/storefront';

interface OfferProps {
  title: string;
  body: string;
  href: string;
}

function Offer({ title, body, href }: OfferProps) {
  return (
    <li>
      <Link
        href={href}
        className="group flex h-full flex-col gap-2 rounded-card border border-line bg-paper px-5 py-5 no-underline"
      >
        <h3 className="m-0 text-lg font-semibold decoration-rose underline-offset-[5px] group-hover:underline">
          {title}
        </h3>
        <p className="m-0 text-muted">{body}</p>
      </Link>
    </li>
  );
}

/**
 * About (prototype About): the shop's intro, what it makes (the sections and their own
 * descriptions), how ordering works, and the shop photo. The intro is the store settings'
 * `aboutIntro`, which the owner edits in the dashboard; until the owner writes the shop's
 * story it states confirmed facts only, with no history, founding year or quality claims
 * (docs/content-gaps.md, section 2; decision 0005).
 */
export function AboutView({ data }: { data: AboutPageData }) {
  const t = useTranslations('About');
  const nav = useTranslations('Nav');
  const contact = useTranslations('Contact');
  const locale = useSiteLocale();
  const { settings, categories } = data;
  const hourLines = useOpeningHoursLines(settings.hours);
  const photo = settings.images.shopInterior;

  return (
    <main id="main" className="flex-1">
      <Container className="pb-24">
        <Breadcrumbs items={[{ label: nav('home'), href: routes.home }, { label: nav('about') }]} />
        <div className="grid grid-cols-1 items-center gap-10 pt-6 pb-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16">
          <header className="flex flex-col gap-4">
            <h1 className="m-0 text-display-xl">{t('title')}</h1>
            <p className="m-0 max-w-[34em] text-lede whitespace-pre-line text-muted">
              {settings.aboutIntro[locale]}
            </p>
          </header>
          <Image
            src={photo.src}
            alt={photo.alt[locale]}
            width={photo.width}
            height={photo.height}
            sizes="(min-width: 1024px) 45vw, 100vw"
            priority
            className="h-auto w-full rounded-panel"
          />
        </div>

        <section aria-labelledby="make-title" className="pb-14">
          <h2 id="make-title" className="m-0 mb-6 text-display-m">
            {t('makeTitle')}
          </h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((category) => (
              <Offer
                key={category.id}
                title={category.name[locale]}
                body={category.description?.[locale] ?? ''}
                href={routes.category(category.slug)}
              />
            ))}
            <Offer title={nav('customOrder')} body={t('customBody')} href={routes.customOrder} />
            <Offer title={nav('ourWork')} body={t('workBody')} href={routes.ourWork} />
          </ul>
        </section>

        <section
          aria-labelledby="order-title"
          className="grid grid-cols-1 gap-6 border-t-[1.5px] border-ink pt-8 lg:grid-cols-2 lg:gap-10"
        >
          <div className="flex flex-col gap-4">
            <h2 id="order-title" className="m-0 text-display-m">
              {t('orderTitle')}
            </h2>
            <p className="m-0 max-w-[34em] text-muted">{t('orderBody')}</p>
            <div className="flex flex-wrap items-center gap-3.5">
              <Button href={settings.whatsapp.url}>
                <WhatsAppIcon />
                {nav('orderWhatsApp')}
              </Button>
              <TextLink href={routes.faq}>{t('faqLink')}</TextLink>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="m-0 text-display-m">{contact('visitTitle')}</h2>
            <p className="m-0 text-muted">{settings.address[locale]}</p>
            {hourLines.map((line) => (
              <p key={line} className="m-0 text-muted">
                {line}
              </p>
            ))}
            <TextLink href={routes.contact} className="self-start">
              {t('contactLink')}
            </TextLink>
          </div>
        </section>
      </Container>
    </main>
  );
}
