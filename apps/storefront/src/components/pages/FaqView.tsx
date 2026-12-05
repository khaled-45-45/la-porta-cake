import { useTranslations } from 'next-intl';

import { AvailabilityLegend } from '@/components/catalog';
import { WhatsAppIcon } from '@/components/icons';
import { Breadcrumbs } from '@/components/shared';
import { Button, Container } from '@/components/ui';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { formatNumber } from '@/lib/format';
import { routes } from '@/lib/routes';
import type { FaqPageData } from '@/lib/storefront';

const STEPS = ['choose', 'send', 'confirm', 'pickup'] as const;

/**
 * Ordering and FAQ (prototype FAQ): how ordering works, what the availability labels
 * mean, and the questions whose answers are stored in the content. The loader
 * (loadFaqPage) has left out unanswered questions; nothing here is written in place of
 * an answer. Questions open with the native <details> element, so they work without
 * JavaScript and with the keyboard.
 */
export function FaqView({ data }: { data: FaqPageData }) {
  const t = useTranslations('Faq');
  const nav = useTranslations('Nav');
  const locale = useSiteLocale();
  const { groups, settings } = data;

  return (
    <main id="main" className="flex-1">
      <Container className="pb-24">
        <Breadcrumbs items={[{ label: nav('home'), href: routes.home }, { label: nav('faq') }]} />
        <header className="flex max-w-[760px] flex-col gap-4 pt-6 pb-10">
          <h1 className="m-0 text-display-xl">{t('title')}</h1>
          <p className="m-0 max-w-[34em] text-lede text-muted">{t('lede')}</p>
        </header>

        <section aria-labelledby="steps-title" className="pb-14">
          <h2 id="steps-title" className="m-0 mb-6 text-display-m">
            {t('stepsTitle')}
          </h2>
          <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li
                key={step}
                className="flex flex-col gap-2 rounded-card border border-line bg-paper px-5 py-5"
              >
                <span aria-hidden="true" className="text-display-s font-display text-rose-ink">
                  {formatNumber(index + 1, locale)}
                </span>
                <h3 className="m-0 text-lg font-semibold">{t(`steps.${step}.title`)}</h3>
                <p className="m-0 text-small text-muted">{t(`steps.${step}.body`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="availability-title" className="pb-14">
          <h2 id="availability-title" className="m-0 mb-6 text-display-m">
            {t('availabilityTitle')}
          </h2>
          <AvailabilityLegend />
        </section>

        {groups.length > 0 ? (
          <section aria-labelledby="questions-title" className="flex max-w-[860px] flex-col gap-10">
            <h2 id="questions-title" className="sr-only">
              {t('questionsTitle')}
            </h2>
            {groups.map((group) => (
              <section key={group.id} aria-labelledby={`faq-${group.id}`}>
                <h3 id={`faq-${group.id}`} className="m-0 mb-3 text-display-s">
                  {group.title[locale]}
                </h3>
                <div className="border-t border-line">
                  {group.items.map((item) => (
                    <details key={item.id} id={item.id} className="group border-b border-line">
                      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                        <span>{item.question[locale]}</span>
                        <span
                          aria-hidden="true"
                          className="shrink-0 text-xl leading-none text-rose-ink transition-transform group-open:rotate-45"
                        >
                          +
                        </span>
                      </summary>
                      <p className="m-0 max-w-[40em] pb-5 leading-[1.85] text-muted">
                        {item.answer?.[locale]}
                      </p>
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </section>
        ) : null}

        <section
          aria-labelledby="more-title"
          className="mt-16 flex flex-col items-start gap-3 rounded-panel bg-sand px-6 py-7 sm:px-8"
        >
          <h2 id="more-title" className="m-0 text-display-s">
            {t('moreTitle')}
          </h2>
          <p className="m-0 text-muted">{t('moreBody')}</p>
          <Button href={settings.whatsapp.url} size="sm">
            <WhatsAppIcon />
            {t('moreAction')}
          </Button>
        </section>
      </Container>
    </main>
  );
}
