import { useTranslations } from 'next-intl';

import type { SizeOption } from '@/components/catalog';
import {
  PRODUCT_CARD_SIZES,
  ProductAvailability,
  ProductCard,
  ProductImage,
  ProductOrder,
} from '@/components/catalog';
import { InstagramIcon } from '@/components/icons';
import { Breadcrumbs, CardGrid } from '@/components/shared';
import { Button, Container, PriceTag, Section, SectionHeading, TextLink } from '@/components/ui';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { formatNumber, formatPriceJod } from '@/lib/format';
import { routes } from '@/lib/routes';
import type { ProductPageData } from '@/lib/storefront';
import { whatsappOrderUrl } from '@/lib/whatsapp';

/**
 * A product page (prototype Product). Shows only what the content supports: the
 * description, sizes, servings and prices appear when they are recorded; otherwise the
 * price reads "Price on request" (decision 0005). Lead time is shown for items made to
 * order. Ordering opens WhatsApp with the product's name, and the size and its price when
 * the visitor picks one of several sizes; there is no online payment.
 *
 * Presentation only: the loader (loadProductPage) has already chosen the public photos,
 * the price to show and the lead time.
 */
export function ProductView({ data }: { data: ProductPageData }) {
  const t = useTranslations('Product');
  const nav = useTranslations('Nav');
  const priceT = useTranslations('Price');
  const locale = useSiteLocale();
  const { product, category, images, priceJod, leadTime, related, settings } = data;
  const name = product.name[locale];
  const [mainImage, ...moreImages] = images;
  const variants = product.variants;
  const named = variants.some((v) => v.label !== null);
  // One size without a name ("serves 12", "per kg"): the single price box says it all.
  const onlySize = variants.length === 1 && !named ? variants[0] : undefined;
  const showSizes = variants.length > 0 && !onlySize;
  const servingsText = (count: number) => t('servings', { count, n: formatNumber(count, locale) });
  const orderUrl = whatsappOrderUrl(settings.whatsapp.number, t('whatsappMessage', { name }));

  // Several sizes: each is a choice, and its WhatsApp message names the size and price.
  const sizes: SizeOption[] = showSizes
    ? variants.map((variant) => {
        const servings = variant.servings === null ? null : servingsText(variant.servings);
        const label = variant.label?.[locale] ?? servings ?? '–';
        const detail = variant.label ? servings : null;
        let price: string | null = null;
        if (variant.priceJod !== null) {
          const amount = formatPriceJod(variant.priceJod, locale);
          price =
            variant.unit === null
              ? amount
              : priceT('perUnit', { price: amount, unit: variant.unit });
        }
        const size = [label, detail && `(${detail})`].filter(Boolean).join(' ');
        return {
          id: variant.id,
          label,
          detail,
          price: (
            <PriceTag
              priceJod={variant.priceJod}
              unit={variant.unit}
              className="text-base text-ink"
            />
          ),
          orderUrl: whatsappOrderUrl(
            settings.whatsapp.number,
            price === null
              ? t('whatsappMessageSize', { name, size })
              : t('whatsappMessageSizePrice', { name, size, price }),
          ),
        };
      })
    : [];

  return (
    <main id="main" className="flex-1">
      <Container>
        <Breadcrumbs
          items={[
            { label: nav('home'), href: routes.home },
            { label: nav('shop'), href: routes.shop },
            ...(category
              ? [{ label: category.name[locale], href: routes.category(category.slug) }]
              : []),
            { label: name },
          ]}
        />
        <div className="grid grid-cols-1 items-start gap-10 pt-8 pb-24 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-18">
          <div className="flex flex-col gap-4">
            <ProductImage
              image={mainImage}
              name={name}
              eager
              sizes="(min-width: 1024px) 640px, 100vw"
              className="aspect-[4/4.8] rounded-panel"
            />
            {moreImages.length > 0 ? (
              <ul className="m-0 grid list-none grid-cols-3 gap-3 p-0">
                {moreImages.map((image) => (
                  <li key={image.src}>
                    <ProductImage
                      image={image}
                      name={name}
                      sizes={PRODUCT_CARD_SIZES}
                      className="aspect-square rounded-card"
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-col gap-7">
            <div className="flex flex-col items-start gap-3.5">
              {category ? (
                <TextLink
                  href={routes.category(category.slug)}
                  className="text-sm font-medium text-rose-ink no-underline"
                >
                  {category.name[locale]}
                </TextLink>
              ) : null}
              <h1 className="m-0 text-display-l">{name}</h1>
              {/* Made to order: the product's own lead time below says more than the general note. */}
              <ProductAvailability
                availability={product.availability}
                withNote={product.availability !== 'preorder'}
              />
              {product.description ? (
                <p className="m-0 max-w-[34em] text-lg leading-[1.85] text-muted">
                  {product.description[locale]}
                </p>
              ) : null}
              {leadTime ? (
                <p className="m-0 font-medium">
                  {'days' in leadTime
                    ? t('leadDays', { days: leadTime.days, n: formatNumber(leadTime.days, locale) })
                    : t('leadHours', {
                        hours: leadTime.hours,
                        n: formatNumber(leadTime.hours, locale),
                      })}
                </p>
              ) : null}
            </div>

            <ProductOrder
              productName={name}
              orderUrl={orderUrl}
              sizes={sizes}
              priceBox={
                // One price for the product. With sizes, the choices carry the prices.
                <div className="flex flex-col gap-1.5 rounded-card border border-line bg-paper px-5.5 py-5">
                  <span className="text-small text-muted">{t('priceLabel')}</span>
                  <PriceTag
                    priceJod={priceJod}
                    unit={onlySize?.unit}
                    className="text-display-m text-ink"
                  />
                  {onlySize?.servings ? (
                    <span className="font-medium">
                      {t('serves', {
                        count: onlySize.servings,
                        n: formatNumber(onlySize.servings, locale),
                      })}
                    </span>
                  ) : null}
                  {priceJod === null ? (
                    <span className="text-small text-muted">{t('priceOnRequestNote')}</span>
                  ) : null}
                </div>
              }
              barPrice={
                <PriceTag
                  priceJod={priceJod}
                  unit={onlySize?.unit}
                  servings={onlySize?.servings ?? null}
                />
              }
              sizesNote={
                variants.some((v) => v.priceJod === null) ? (
                  <p className="m-0 text-small text-muted">{t('priceOnRequestNote')}</p>
                ) : null
              }
            >
              <Button href={settings.instagram.url} variant="line" block>
                <InstagramIcon />
                {t('instagram')}
              </Button>
              <p className="m-0 text-small text-muted">{t('orderNote')}</p>
            </ProductOrder>
          </div>
        </div>
      </Container>

      {related.length > 0 && category ? (
        <Section tone="paper" spacing="tight" aria-labelledby="related-title">
          <Container>
            <SectionHeading
              id="related-title"
              title={t('relatedTitle')}
              className="mb-8"
              action={<TextLink href={routes.category(category.slug)}>{t('relatedAll')}</TextLink>}
            />
            <CardGrid variant="products">
              {related.map((item) => (
                <li key={item.id}>
                  <ProductCard product={item} headingLevel={3} />
                </li>
              ))}
            </CardGrid>
          </Container>
        </Section>
      ) : null}
    </main>
  );
}
