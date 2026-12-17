import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { ProductCard, ProductPrice } from '@/components/catalog';
import { DesignCard } from '@/components/designs';
import type { HeroSlideItem } from '@/components/shared';
import { CardGrid, HeroSlideshow } from '@/components/shared';
import { useOpeningHoursLines } from '@/components/site';
import {
  ARCH_TOP,
  ArchFrame,
  Button,
  Container,
  Section,
  SectionHeading,
  TextLink,
} from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { primaryPublicImage } from '@/lib/catalog';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { routes } from '@/lib/routes';
import type { HomeData } from '@/lib/storefront';
import { whatsappOrderUrl } from '@/lib/whatsapp';

/**
 * The home page (redesign 2026-12, decision 0019), built only from repository data.
 *
 * A photo slideshow comes first, then the shop's sections as doors with their item counts, then
 * the shop window itself: a glass panel with one shelf per section, the ready products
 * standing on it with their price cards, each shelf with a link to the whole section.
 * Below it: occasion cakes, designs, sugar paste or printed photo, and the visit details.
 */
export function HomeView({ data }: { data: HomeData }) {
  const t = useTranslations('Home');
  const nav = useTranslations('Nav');
  const gallery = useTranslations('Gallery');
  const catalog = useTranslations('Catalog');
  const locale = useSiteLocale();
  const itemCount = (count: number) => catalog('count', { count, n: formatNumber(count, locale) });
  const { settings } = data;
  const hourLines = useOpeningHoursLines(settings.hours);
  const phone = <bdi dir="ltr">{settings.phone.display}</bdi>;
  const listFormat = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' });

  // Each slide names its cake: a design's occasions (or its decoration), or a product's price.
  const slides: HeroSlideItem[] = data.heroSlides.flatMap((slide): HeroSlideItem[] => {
    if (slide.kind === 'design') {
      const { design } = slide;
      const occasions = data.occasions
        .filter((o) => design.occasionIds.includes(o.id))
        .map((o) => o.name[locale]);
      return [
        {
          key: `design-${design.id}`,
          href: routes.design(design.slug),
          image: { src: design.image.src, alt: design.image.alt[locale] },
          title: design.title[locale],
          detail:
            occasions.length > 0
              ? listFormat.format(occasions)
              : gallery(`decoration.${design.decoration}`),
          action: t('slideshow.viewDesign'),
        },
      ];
    }
    const { product } = slide;
    const image = primaryPublicImage(product);
    if (!image) return [];
    return [
      {
        key: `product-${product.id}`,
        href: routes.product(product.slug),
        image: { src: image.src, alt: image.alt[locale] },
        title: product.name[locale],
        detail: <ProductPrice product={product} />,
        action: t('slideshow.viewProduct'),
      },
    ];
  });

  return (
    <main id="main" className="flex-1">
      {/* The opening: photos of our cakes, one after another, with little text, inside the
          gate drawn under the header (the owner's pick, 2026-12-09). The headline stays for
          screen readers and search engines. */}
      <Container className="pt-3 max-sm:px-2.5 sm:pt-4">
        <h1 className="sr-only">{t('heroTitle')}</h1>
        <HeroSlideshow
          slides={slides}
          labels={{
            label: t('slideshow.label'),
            slides: slides.map((_, i) =>
              t('slideshow.slide', {
                n: formatNumber(i + 1, locale),
                total: formatNumber(slides.length, locale),
              }),
            ),
            goTo: slides.map((_, i) => t('slideshow.goTo', { n: formatNumber(i + 1, locale) })),
            pause: t('slideshow.pause'),
            play: t('slideshow.play'),
            previous: t('slideshow.previous'),
            next: t('slideshow.next'),
          }}
        />
      </Container>

      {/* The shop's sections, each a door with its photo and how many items it has. */}
      <section aria-labelledby="doors-title" className="pt-8 sm:pt-12">
        <Container>
          <h2 id="doors-title" className="sr-only">
            {t('doorsTitle')}
          </h2>
          <ul
            className={cn(
              'm-0 grid list-none grid-cols-1 gap-3 p-0 sm:gap-6',
              data.categoryDoors.length > 1 && 'grid-cols-2',
            )}
          >
            {data.categoryDoors.map(({ category, image, productCount }) => (
              <li key={category.id} className="flex">
                <Link
                  href={routes.category(category.slug)}
                  className="group flex w-full items-center gap-3 rounded-card border border-line bg-paper p-3 no-underline shadow-[0_10px_28px_-18px_rgb(60_30_30/0.25)] transition-colors hover:border-rose sm:gap-5 sm:p-5"
                >
                  {image ? (
                    <ArchFrame outlined className="w-[3.75rem] shrink-0 sm:w-[6.5rem]">
                      <span className="relative block aspect-[3/4] bg-sand">
                        <Image
                          src={image.src}
                          alt=""
                          fill
                          sizes="(min-width: 640px) 96px, 56px"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </span>
                    </ArchFrame>
                  ) : null}
                  <span className="flex min-w-0 flex-col gap-1">
                    <h3 className="m-0 font-title text-base leading-snug sm:text-display-s">
                      {category.name[locale]}
                    </h3>
                    <span className="text-small font-bold text-rose-ink">
                      {itemCount(productCount)}
                    </span>
                    {t.has(`doorNote.${category.slug}`) ? (
                      <span className="text-small text-muted max-sm:hidden">
                        {t(`doorNote.${category.slug}`)}
                      </span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* The shop window: a shelf per section, ready products on it, behind glass. */}
      {data.shelves.length > 0 ? (
        <section aria-labelledby="featured-title" className="pt-8 sm:pt-12">
          <Container className="max-sm:px-3">
            <div className="relative isolate overflow-hidden rounded-panel bg-sand">
              {/* Two light streaks on the glass. Decoration only, under the cards. */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-[-40%] start-[22%] -z-10 w-28 rotate-[18deg] bg-gradient-to-r from-transparent via-white/70 to-transparent max-sm:hidden night:via-white/[0.05]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-[-40%] start-[31%] -z-10 w-8 rotate-[18deg] bg-gradient-to-r from-transparent via-white/60 to-transparent max-sm:hidden night:via-white/[0.04]"
              />
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-5 pt-6 sm:px-8 sm:pt-8">
                <h2 id="featured-title" className="m-0 text-display-m">
                  {t('featuredTitle')}
                </h2>
                <p className="m-0 max-w-[36em] text-small text-muted">{t('featuredLede')}</p>
              </div>
              {data.shelves.map(({ category, products }, shelfIndex) => {
                const titleId = `shelf-${category.slug}`;
                return (
                  <section
                    key={category.id}
                    aria-labelledby={titleId}
                    className="flex flex-col gap-4 py-7 sm:py-9"
                  >
                    <div className="flex items-baseline justify-between gap-4 px-5 sm:px-8">
                      <h3 id={titleId} className="m-0 text-display-s">
                        {category.name[locale]}
                      </h3>
                      <TextLink
                        href={routes.category(category.slug)}
                        className="shrink-0 text-small"
                      >
                        {t('shelfAll')}
                        <span className="sr-only">: {category.name[locale]}</span>
                      </TextLink>
                    </div>
                    <CardGrid
                      variant="shelf"
                      className="scroll-px-5 px-5 pt-1 pb-1 sm:scroll-px-8 sm:px-8"
                    >
                      {products.map((product, index) => (
                        <li key={product.id} className="flex snap-start">
                          <ProductCard
                            product={product}
                            headingLevel={3}
                            eager={shelfIndex === 0 && index < 2}
                            className="w-full"
                          />
                        </li>
                      ))}
                    </CardGrid>
                  </section>
                );
              })}
              <div className="palette-deep bg-ink px-5 py-4 text-small text-on-ink focus-ring-on-dark sm:px-8">
                <p className="m-0">
                  {t.rich('availabilityNote', {
                    number: settings.phone.display,
                    phone: () => phone,
                  })}
                </p>
              </div>
            </div>
          </Container>
        </section>
      ) : null}

      {/* Celebration cakes, with the shop-window photo */}
      <Section aria-labelledby="occasion-title" className="pb-0 max-md:pb-0">
        <Container>
          <div className="palette-deep grid grid-cols-1 overflow-hidden rounded-panel border border-line bg-ink text-paper focus-ring-on-dark md:grid-cols-2">
            <div className="flex flex-col justify-center gap-4 p-6 sm:p-10 lg:p-14">
              <h2 id="occasion-title" className="m-0 text-display-l">
                {t('occasionTitle')}
              </h2>
              <p className="m-0 max-w-[30em] text-on-ink-muted">{t('occasionBody')}</p>
              <Button
                href={whatsappOrderUrl(settings.whatsapp.number, t('occasionMessage'))}
                variant="rose"
                className="self-start"
              >
                {t('occasionCta')}
              </Button>
            </div>
            {/* The photo opens our work, where the occasion cakes are (the owner's ask: every
                cake photo leads somewhere, 2026-12-17). Its name says where it goes. */}
            <Link
              href={routes.ourWork}
              className="group relative block min-h-60 overflow-hidden bg-ink-hover max-md:order-first md:min-h-[22rem]"
            >
              <Image
                src={settings.images.shopWindow.src}
                alt={settings.images.shopWindow.alt[locale]}
                fill
                sizes="(min-width: 768px) 640px, 100vw"
                // Keeps the cake, not the ceiling.
                className="object-cover object-[50%_72%] transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <span className="sr-only">{t('occasionPhotoLink')}</span>
            </Link>
          </div>
        </Container>
      </Section>

      {/* Choose by occasion: published designs */}
      {data.featuredDesigns.length > 0 ? (
        <Section aria-labelledby="designs-title" className="pb-0 max-md:pb-0">
          <Container>
            <SectionHeading
              id="designs-title"
              title={t('designsTitle')}
              lede={t('designsLede')}
              className="mb-7 sm:mb-10"
              action={
                <TextLink href={routes.ourWork}>
                  {t('shelfAll')}
                  <span className="sr-only">: {nav('ourWork')}</span>
                </TextLink>
              }
            />
            <CardGrid variant="designs">
              {data.featuredDesigns.map((design) => (
                <li key={design.id} className="flex">
                  <DesignCard
                    design={design}
                    occasions={data.occasions}
                    headingLevel={3}
                    className="w-full"
                  />
                </li>
              ))}
            </CardGrid>
          </Container>
        </Section>
      ) : null}

      {/* Sugar paste or printed photo */}
      {data.decorationExamples.length > 0 ? (
        <Section aria-labelledby="decor-title" className="pb-0 max-md:pb-0">
          <Container>
            <SectionHeading
              id="decor-title"
              title={t('decorTitle')}
              lede={t('decorLede')}
              className="mb-7 sm:mb-10"
            />
            <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:gap-6 lg:grid-cols-2">
              {data.decorationExamples.map(({ decoration, design }) => (
                <li
                  key={decoration}
                  className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-center gap-5 rounded-panel bg-sand p-4 sm:gap-7 sm:p-5"
                >
                  {/* The photo opens its design's page; the photo's text (the design's
                      title) names the link. The arch top shapes the focus ring too. */}
                  <Link href={routes.design(design.slug)} className={cn('group block', ARCH_TOP)}>
                    <ArchFrame outlined>
                      <div className="relative aspect-[4/5] bg-cream">
                        <Image
                          src={design.image.src}
                          alt={design.image.alt[locale]}
                          fill
                          sizes="(min-width: 1024px) 240px, 40vw"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                    </ArchFrame>
                  </Link>
                  <div className="flex flex-col gap-2">
                    <h3 className="m-0 text-display-s">{gallery(`decoration.${decoration}`)}</h3>
                    <p className="m-0 text-muted">{t(`decorBody.${decoration}`)}</p>
                    <p className="m-0 text-small font-bold text-rose-ink">
                      {t(`decorNote.${decoration}`)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </Container>
        </Section>
      ) : null}

      {/* Visit us */}
      <Section aria-labelledby="visit-title">
        <Container>
          <SectionHeading id="visit-title" title={t('visitTitle')} className="mb-7 sm:mb-10" />
          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
            <div className="flex flex-col gap-2 rounded-card bg-paper p-6">
              <h3 className="m-0 text-display-s">{t('visitAddress')}</h3>
              <p className="m-0 text-muted">{settings.address[locale]}</p>
              <TextLink href={settings.mapsUrl} className="mt-auto self-start">
                {t('visitMap')}
              </TextLink>
            </div>
            <div className="flex flex-col gap-2 rounded-card bg-paper p-6">
              <h3 className="m-0 text-display-s">{t('visitContact')}</h3>
              <p className="m-0 tabular-nums">
                <TextLink href={`tel:${settings.phone.e164}`}>{phone}</TextLink>
              </p>
              <TextLink href={settings.whatsapp.url} className="self-start">
                {nav('orderWhatsApp')}
              </TextLink>
              {hourLines.map((line) => (
                <p key={line} className="m-0 text-small text-muted">
                  {line}
                </p>
              ))}
            </div>
            <div className="flex flex-col gap-2 rounded-card bg-paper p-6">
              <h3 className="m-0 text-display-s">{t('visitFollow')}</h3>
              <p className="m-0 text-muted">{t('visitFollowBody')}</p>
              <TextLink href={settings.instagram.url} className="mt-auto self-start">
                <bdi dir="ltr">@{settings.instagram.handle}</bdi>
              </TextLink>
            </div>
          </div>
        </Container>
      </Section>
    </main>
  );
}
