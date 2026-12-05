import { Fragment } from 'react';

import type { Product } from '@la-porta/domain';

import { PriceTag } from '@/components/ui';
import { cardPrices } from '@/lib/catalog';
import { cn } from '@/lib/cn';

interface ProductPriceProps {
  product: Product;
  className?: string;
}

/**
 * A product's prices as confirmed by the shop, each with its unit or servings
 * ("7 JOD per kg", "6 JOD, serves 8"), one line per size; or "Price on request"
 * (decision 0005). Which sizes to show is decided by cardPrices(); nothing is estimated.
 */
export function ProductPrice({ product, className }: ProductPriceProps) {
  const prices = cardPrices(product);
  if (prices.length === 0) return <PriceTag priceJod={null} className={className} />;
  return (
    <span className={cn('flex flex-col', className)}>
      {prices.map((price, index) => (
        <Fragment key={price.id}>
          {/* A space for screen readers between sizes; a flex column does not draw it. */}
          {index > 0 ? ' ' : null}
          <PriceTag priceJod={price.priceJod} unit={price.unit} servings={price.servings} />
        </Fragment>
      ))}
    </span>
  );
}
