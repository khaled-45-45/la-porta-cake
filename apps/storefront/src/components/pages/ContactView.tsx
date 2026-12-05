import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { InstagramIcon, WhatsAppIcon } from '@/components/icons';
import { useOpeningHoursLines } from '@/components/site';
import { Breadcrumbs } from '@/components/shared';
import { Button, Container, TextLink } from '@/components/ui';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { routes } from '@/lib/routes';
import type { ContactPageData } from '@/lib/storefront';

interface ChannelProps {
  title: string;
  /** What the visitor reaches: the number or account, shown so it can be copied. */
  detail: ReactNode;
  href: string;
  action: string;
  icon?: ReactNode;
  primary?: boolean;
}

function Channel({ title, detail, href, action, icon, primary = false }: ChannelProps) {
  return (
    <li className="flex flex-col gap-2 rounded-card border border-line bg-paper px-5 py-5">
      <h3 className="m-0 text-lg font-semibold">{title}</h3>
      <p className="m-0 text-muted">{detail}</p>
      <Button
        href={href}
        size="sm"
        variant={primary ? 'dark' : 'line'}
        className="mt-auto self-start"
      >
        {icon}
        {action}
      </Button>
    </li>
  );
}

/**
 * Contact (prototype Contact). Every detail comes from the verified store settings
 * (docs/content-gaps.md, section 1): WhatsApp, phone, Instagram, Facebook, the address with
 * a Google Maps link and the shop's embedded Google map (decision 0015), opening hours and
 * delivery.
 * Messenger appears only once its link is known; delivery areas and fees are not stated
 * because they are not confirmed.
 */
export function ContactView({ data }: { data: ContactPageData }) {
  const t = useTranslations('Contact');
  const nav = useTranslations('Nav');
  const locale = useSiteLocale();
  const { settings } = data;
  const hourLines = useOpeningHoursLines(settings.hours);
  const phone = <bdi dir="ltr">{settings.phone.display}</bdi>;

  return (
    <main id="main" className="flex-1">
      <Container className="pb-24">
        <Breadcrumbs
          items={[{ label: nav('home'), href: routes.home }, { label: nav('contact') }]}
        />
        <header className="flex max-w-[760px] flex-col gap-4 pt-6 pb-10">
          <h1 className="m-0 text-display-xl">{t('title')}</h1>
          <p className="m-0 max-w-[34em] text-lede text-muted">{t('lede')}</p>
        </header>

        <section aria-labelledby="channels-title" className="pb-14">
          <h2 id="channels-title" className="sr-only">
            {t('channelsTitle')}
          </h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            <Channel
              title={t('whatsapp')}
              detail={phone}
              href={settings.whatsapp.url}
              action={t('whatsappAction')}
              icon={<WhatsAppIcon />}
              primary
            />
            <Channel
              title={t('phone')}
              detail={phone}
              href={`tel:${settings.phone.e164}`}
              action={t('phoneAction')}
            />
            <Channel
              title={t('instagram')}
              detail={<bdi dir="ltr">@{settings.instagram.handle}</bdi>}
              href={settings.instagram.url}
              action={t('instagramAction')}
              icon={<InstagramIcon />}
            />
            <Channel
              title={t('facebook')}
              detail={settings.name[locale]}
              href={settings.facebook.url}
              action={t('facebookAction')}
            />
            {settings.messenger.url ? (
              <Channel
                title={t('messenger')}
                detail={settings.name[locale]}
                href={settings.messenger.url}
                action={t('messengerAction')}
              />
            ) : null}
          </ul>
        </section>

        <section
          aria-labelledby="visit-title"
          className="grid grid-cols-1 gap-6 border-t-[1.5px] border-ink pt-8 lg:grid-cols-3 lg:gap-10"
        >
          <h2 id="visit-title" className="m-0 text-display-m lg:col-span-3">
            {t('visitTitle')}
          </h2>
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-lg font-semibold">{t('address')}</h3>
            <p className="m-0 text-muted">{settings.address[locale]}</p>
            <TextLink href={settings.mapsUrl} className="self-start">
              {t('map')}
            </TextLink>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-lg font-semibold">{t('hours')}</h3>
            {hourLines.map((line) => (
              <p key={line} className="m-0 text-muted">
                {line}
              </p>
            ))}
          </div>
          {settings.delivery.available ? (
            <div className="flex flex-col gap-2">
              <h3 className="m-0 text-lg font-semibold">{t('deliveryTitle')}</h3>
              <p className="m-0 text-muted">{t('delivery')}</p>
            </div>
          ) : null}
          {settings.mapEmbedUrl ? (
            // Google's own embed, loaded when the visitor scrolls near it. The sandbox lets
            // the map run and open Google Maps in a new tab, and nothing else.
            <iframe
              src={settings.mapEmbedUrl}
              title={t('mapTitle')}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              allowFullScreen
              className="block aspect-[4/3] w-full rounded-card border border-line bg-paper sm:aspect-[2/1] lg:col-span-3 lg:aspect-[5/2]"
            />
          ) : null}
        </section>
      </Container>
    </main>
  );
}
