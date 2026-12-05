import { useLocale, useTranslations } from 'next-intl';

import type { PriceUnit } from '@la-porta/domain';
import { DEFAULT_LOCALE, isLocale } from '@la-porta/domain/locale';

import { cn } from '@/lib/cn';
import { formatNumber, formatPriceJod } from '@/lib/format';

interface PriceTagProps {
  /** Confirmed price in JOD, or null when the price is not confirmed (decision 0005). */
  priceJod: number | null;
  /** What the price buys, when not the whole item: "7 JOD per kg". */
  unit?: PriceUnit | null;
  /** How many people the size serves, shown after the price: "9 JOD, serves 12". */
  servings?: number | null;
  className?: string;
}

/**
 * A price with Western digits, its unit and the servings it covers, as recorded; or
 * "السعر عند الطلب" / "Price on request".
 */
export function PriceTag({ priceJod, unit = null, servings = null, className }: PriceTagProps) {
  const t = useTranslations('Price');
  const current = useLocale();
  const locale = isLocale(current) ? current : DEFAULT_LOCALE;

  let text = t('onRequest');
  if (priceJod !== null) {
    const price = formatPriceJod(priceJod, locale);
    text = unit === null ? price : t('perUnit', { price, unit });
    if (servings !== null) {
      const serves = t('serves', { count: servings, n: formatNumber(servings, locale) });
      text = t('withServings', { price: text, serves });
    }
  }

  return (
    <span
      data-price={priceJod === null ? 'on-request' : 'confirmed'}
      className={cn('text-small text-muted', className)}
    >
      {text}
    </span>
  );
}
