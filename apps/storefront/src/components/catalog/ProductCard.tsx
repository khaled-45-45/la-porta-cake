import { useId } from 'react';

import type { Product } from '@la-porta/domain';

import { ArchFrame, AvailabilityBadge } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { isPublicProduct, primaryPublicImage } from '@/lib/catalog';
import { cn } from '@/lib/cn';
import { routes } from '@/lib/routes';

import { ProductImage } from './ProductImage';
import { ProductPrice } from './ProductPrice';

interface ProductCardProps {
  product: Product;
  headingLevel?: 2 | 3;
  /** Load the photo straight away, for cards in the first row (no preload). */
  eager?: boolean;
  className?: string;
}

/**
 * A product in a grid, shown as in the shop window: the photo stands in an arch on a shelf
 * with the availability badge, and the name and price sit on a price card below it, like the
 * cards in the vitrine. The whole card links to the product page.
 * No category line: the owner found «قوالب جاهزة» under the photo a repeat of the green
 * «جاهز» badge (2026-12-04). The shop's section chips and the category pages group them.
 *
 * Screen readers hear the product name as the link's name, then the availability and
 * price as its description.
 *
 * Server component: it reads the visibility rules, which never reach the browser, and
 * draws nothing for an inactive product even if a data source passes one by mistake.
 */
export function ProductCard({
  product,
  headingLevel = 2,
  eager = false,
  className,
}: ProductCardProps) {
  const locale = useSiteLocale();
  const ids = { name: useId(), availability: useId(), price: useId() };
  if (!isPublicProduct(product)) return null;

  const name = product.name[locale];
  const Heading = `h${headingLevel}` as const;
  const describedBy = `${ids.availability} ${ids.price}`;

  return (
    <Link
      href={routes.product(product.slug)}
      data-product={product.slug}
      aria-labelledby={ids.name}
      aria-describedby={describedBy}
      className={cn('group flex flex-col no-underline', className)}
    >
      <div className="relative pb-2.5">
        {/* The photo stands in a small copy of the hero's doorway; its line ends on the shelf. */}
        <ArchFrame outlined>
          <ProductImage
            image={primaryPublicImage(product)}
            name={name}
            decorative
            eager={eager}
            className="aspect-[4/5]"
          />
        </ArchFrame>
        {/* At the foot of the photo: the arch takes the top corners. */}
        <span id={ids.availability} className="absolute start-3 bottom-4.5">
          <AvailabilityBadge availability={product.availability} />
        </span>
        {/* The shelf. It reaches into the grid gap (--shelf-bleed), so a row reads as one.
            At night it catches the caramel light, or it would vanish on the dark glass. */}
        <span
          aria-hidden="true"
          className="absolute -inset-x-[var(--shelf-bleed,6px)] bottom-0 h-2.5 rounded-[3px] bg-line shadow-[inset_0_-3px_0_rgb(0_0_0/0.1)] night:bg-rose/35"
        />
      </div>
      {/* The price card. Its notch is a square turned 45°: the top and left edges draw the
          point upwards in both directions, so the physical border widths are on purpose. */}
      <div className="relative mt-3.5 flex flex-1 flex-col gap-0.5 rounded-field border border-line bg-cream px-3.5 pt-2.5 pb-3 before:absolute before:start-6 before:-top-[7px] before:size-3 before:rotate-45 before:[border-width:1px_0_0_1px] before:border-solid before:border-line before:bg-cream before:content-['']">
        <Heading
          id={ids.name}
          className="relative m-0 font-title text-base leading-[1.45] decoration-rose decoration-2 underline-offset-[5px] group-hover:underline sm:text-[1.0625rem]"
        >
          {name}
        </Heading>
        <span id={ids.price} className="relative">
          <ProductPrice product={product} />
        </span>
      </div>
    </Link>
  );
}
