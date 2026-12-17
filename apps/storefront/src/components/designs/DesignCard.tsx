import Image from 'next/image';
import { useTranslations } from 'next-intl';

import type { Design, Occasion } from '@la-porta/domain';

import { ArchFrame, Button } from '@/components/ui';
import { Link } from '@/i18n/navigation';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { isPublicDesign } from '@/lib/catalog';
import { cn } from '@/lib/cn';
import { routes } from '@/lib/routes';

import { OccasionTags } from './OccasionTags';

/** Card widths: four columns on wide screens, three on tablets, two on phones (prototype .gal). */
export const DESIGN_CARD_SIZES = '(min-width: 1100px) 290px, (min-width: 640px) 33vw, 50vw';

interface DesignCardProps {
  design: Design;
  /** All occasions; the card shows the ones this design is tagged with. */
  occasions: readonly Occasion[];
  headingLevel?: 2 | 3;
  /** Load the photo straight away, for cards in the first row (no preload). */
  eager?: boolean;
  className?: string;
}

/**
 * A cake from the work gallery (prototype .card): photo in the arch, decoration type, title, occasion
 * tags and the "I want one like this" button. The title links to the design's page; the
 * button opens the custom-order form with this design chosen.
 *
 * The whole card opens the design's page, like a product card, so a tap on the photo works
 * too (the owner's ask, 2026-12-17). It is one link, not two: the title's link stretches
 * over the card (its ::after covers the article), and the button sits above that layer.
 * Keyboard and screen-reader users meet a single stop for the page and one for the button.
 *
 * Draws nothing for an unpublished design or one whose photo is not public, so a pending
 * image can never reach a page even if a data source passes one by mistake.
 */
export function DesignCard({
  design,
  occasions,
  headingLevel = 2,
  eager = false,
  className,
}: DesignCardProps) {
  const t = useTranslations('Gallery');
  const locale = useSiteLocale();
  if (!isPublicDesign(design)) return null;

  const title = design.title[locale];
  const Heading = `h${headingLevel}` as const;
  const tags = occasions
    .filter((o) => design.occasionIds.includes(o.id))
    .map((o) => o.name[locale]);

  return (
    <article data-design={design.slug} className={cn('relative flex flex-col gap-3', className)}>
      <ArchFrame outlined>
        <div className="relative aspect-[4/5] bg-sand">
          <Image
            src={design.image.src}
            alt={design.image.alt[locale]}
            fill
            sizes={DESIGN_CARD_SIZES}
            loading={eager ? 'eager' : 'lazy'}
            className="object-cover"
          />
        </div>
      </ArchFrame>
      <div className="flex flex-1 flex-col gap-2">
        <span className="text-[0.8125rem] font-bold text-rose-ink">
          {t(`decoration.${design.decoration}`)}
        </span>
        <Heading className="m-0 font-title text-base leading-[1.45] sm:text-[1.0625rem]">
          <Link
            href={routes.design(design.slug)}
            className="text-ink no-underline after:absolute after:inset-0 after:content-[''] hover:underline focus-visible:underline"
          >
            {title}
          </Link>
        </Heading>
        <OccasionTags occasions={tags} isMini={design.isMini} />
        <Button
          href={routes.customOrderFor(design.slug)}
          variant="line"
          size="sm"
          block
          aria-label={t('orderLikeThisLabel', { title })}
          // Above the title link's layer, so it still opens the custom-order form.
          className="relative z-[1] mt-auto"
        >
          {t('orderLikeThis')}
        </Button>
      </div>
    </article>
  );
}
