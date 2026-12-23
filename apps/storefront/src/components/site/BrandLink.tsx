import { useTranslations } from 'next-intl';

import { DoorwayMark } from '@/components/icons';
import { Link } from '@/i18n/navigation';
import { useSiteLocale } from '@/i18n/use-site-locale';
import { cn } from '@/lib/cn';
import { routes } from '@/lib/routes';

/**
 * The La Porta logo: the cherry doorway mark, the shop name and a short line under
 * it. Links to the home page in the current language.
 */
export function BrandLink({ className }: { className?: string }) {
  const t = useTranslations('Nav');
  const locale = useSiteLocale();
  const isArabic = locale === 'ar';

  return (
    <Link
      href={routes.home}
      className={cn('flex items-center gap-2 no-underline sm:gap-3', className)}
    >
      {/* A little smaller on phones under 360px, so the header keeps one row. */}
      <DoorwayMark className="h-[36px] w-[28px] shrink-0 text-rose max-[22.5rem]:h-[32px] max-[22.5rem]:w-[25px] [&_path]:stroke-[2.4]" />
      <span
        className={cn(
          'text-[1.625rem] leading-none whitespace-nowrap max-[22.5rem]:text-[1.375rem]',
          isArabic ? 'font-display font-bold' : 'font-latin font-extrabold tracking-[-0.02em]',
        )}
      >
        {t('brandName')}
      </span>
    </Link>
  );
}
