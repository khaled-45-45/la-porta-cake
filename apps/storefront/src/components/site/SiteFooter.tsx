import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import type { Category, StoreSettings } from '@la-porta/domain';
import type { Locale } from '@la-porta/domain/locale';
import { DEFAULT_LOCALE, isLocale } from '@la-porta/domain/locale';

import { FacebookIcon, InstagramIcon, WhatsAppIcon } from '@/components/icons';
import { buttonClassName, Container } from '@/components/ui';

import { useOpeningHoursLines } from './OpeningHours';

interface SiteFooterProps {
  /** Verified store details (Phase 2 content); nothing here is typed in by hand. */
  settings: StoreSettings;
  /** Kept for caller compatibility. */
  categories?: readonly Category[];
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="m-0 mb-3.5 font-title text-lg text-paper">{title}</h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0 text-[0.9375rem] text-on-ink-muted">
        {children}
      </ul>
    </div>
  );
}

const linkClass = 'no-underline transition-colors hover:text-rose-soft';

/**
 * The site footer (prototype Footer): brand, visit details, contact links and page links.
 * Every contact detail comes from the store settings; Messenger appears only once its
 * link is known.
 */
export function SiteFooter({ settings }: SiteFooterProps) {
  const t = useTranslations('Footer');
  const nav = useTranslations('Nav');
  const current = useLocale();
  const locale: Locale = isLocale(current) ? current : DEFAULT_LOCALE;

  const hourLines = useOpeningHoursLines(settings.hours);

  return (
    // The footer keeps the day palette in night mode: it stays the dark band it is by day,
    // set off from the night page by its top rule (decision 0016).
    <footer className="palette-deep border-t border-ink-line bg-ink text-on-ink focus-ring-on-dark">
      <Container>
        <div className="grid grid-cols-1 gap-8 pt-14 pb-8 sm:grid-cols-2 sm:gap-12 sm:pt-18 sm:pb-12 nav:grid-cols-[1.4fr_1fr_1fr]">
          <div className="flex flex-col gap-3.5">
            <p className="m-0 font-display text-[2rem] font-bold tracking-[-0.02em] text-paper">
              {nav('brandName')}
            </p>
            <p className="m-0 text-[0.9375rem] text-on-ink-muted">{t('tagline')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <a
                href={settings.whatsapp.url}
                className={buttonClassName({ variant: 'light', size: 'sm' })}
              >
                {nav('orderWhatsApp')}
              </a>
              <a
                href={settings.instagram.url}
                className={buttonClassName({
                  size: 'sm',
                  className: 'border-muted bg-transparent text-paper hover:bg-ink-hover',
                })}
              >
                {t('instagram')}
              </a>
            </div>
          </div>

          <FooterColumn title={t('visit')}>
            <li>{settings.address[locale]}</li>
            {hourLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
            <li>
              <a
                href={settings.mapsUrl}
                className="underline underline-offset-[5px] transition-colors hover:text-rose-soft"
              >
                {t('map')}
              </a>
            </li>
          </FooterColumn>

          <FooterColumn title={t('contact')}>
            <li>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={settings.whatsapp.url}
                  aria-label={t('whatsapp')}
                  className="inline-flex size-11 items-center justify-center rounded-full border border-ink-line text-paper transition-colors hover:border-rose-soft hover:text-rose-soft"
                >
                  <WhatsAppIcon className="size-5" />
                </a>
                <a
                  href={settings.instagram.url}
                  aria-label={t('instagram')}
                  className="inline-flex size-11 items-center justify-center rounded-full border border-ink-line text-paper transition-colors hover:border-rose-soft hover:text-rose-soft"
                >
                  <InstagramIcon className="size-5" />
                </a>
                <a
                  href={settings.facebook.url}
                  aria-label={t('facebook')}
                  className="inline-flex size-11 items-center justify-center rounded-full border border-ink-line text-paper transition-colors hover:border-rose-soft hover:text-rose-soft"
                >
                  <FacebookIcon className="size-5" />
                </a>
              </div>
            </li>
            {settings.messenger.url ? (
              <li>
                <a href={settings.messenger.url} className={linkClass}>
                  {t('messenger')}
                </a>
              </li>
            ) : null}
            {settings.delivery.available ? <li>{t('delivery')}</li> : null}
          </FooterColumn>
        </div>

        <div className="flex flex-wrap justify-between gap-x-8 gap-y-3 border-t border-ink-line py-5.5 text-[0.8125rem] text-on-ink-faint">
          <span>{t('copyright', { name: settings.name[locale] })}</span>
          <span>{t('paymentNote')}</span>
        </div>
      </Container>
    </footer>
  );
}
