'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { useSiteLocale } from '@/i18n/use-site-locale';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';

/** A public product photo, as the browser needs it: its address and its text in the page's language. */
export interface ProductPhoto {
  src: string;
  alt: string;
}

interface ProductPhotosProps {
  /** Two or more approved public photos, the main one first. */
  photos: readonly ProductPhoto[];
  /** Product name, for the name of the row of small photos. */
  name: string;
}

/**
 * A product's photos on its page when it has more than one: the big photo, and under it a
 * small copy of each. Pressing a small photo shows it big, so every photo on the page does
 * something (the owner's ask, 2026-12-17).
 *
 * The small photos are buttons: each says which photo it shows, and aria-pressed says which
 * one is shown. The big photo's text is the shown photo's own.
 *
 * Client component: it receives only the address and text of photos the page loader has
 * already approved as public (ProductView), never the product record.
 */
export function ProductPhotos({ photos, name }: ProductPhotosProps) {
  const t = useTranslations('Product');
  const locale = useSiteLocale();
  const [shownIndex, setShownIndex] = useState(0);
  const shown = photos[shownIndex] ?? photos[0];
  if (!shown) return null;

  return (
    <>
      <div className="relative aspect-[4/4.8] overflow-hidden rounded-panel bg-sand">
        <Image
          src={shown.src}
          alt={shown.alt}
          fill
          sizes="(min-width: 1024px) 640px, 100vw"
          loading="eager"
          className="object-cover"
        />
      </div>
      <ul
        aria-label={t('photosLabel', { name })}
        className="m-0 grid list-none grid-cols-3 gap-3 p-0"
      >
        {photos.map((photo, i) => {
          const pressed = i === shownIndex;
          return (
            <li key={photo.src}>
              <button
                type="button"
                aria-pressed={pressed}
                onClick={() => setShownIndex(i)}
                className={cn(
                  'relative block aspect-square w-full cursor-pointer overflow-hidden rounded-card bg-sand ring-offset-2 ring-offset-cream transition-shadow',
                  pressed ? 'ring-2 ring-rose' : 'ring-1 ring-line hover:ring-2 hover:ring-rose/50',
                )}
              >
                <Image
                  src={photo.src}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 200px, 33vw"
                  className="object-cover"
                />
                <span className="sr-only">
                  {t('showPhoto', { n: formatNumber(i + 1, locale) })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
