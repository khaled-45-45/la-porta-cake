import { useTranslations } from 'next-intl';

import { DoorwayMark } from '@/components/icons';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { routes } from '@/lib/routes';

/**
 * The La Porta logo: the cherry doorway mark, "La Porta" set heavy and a short line under
 * it. Links to the home page in the current language.
 */
export function BrandLink({ className }: { className?: string }) {
  const t = useTranslations('Nav');

  return (
    <Link href={routes.home} className={cn('flex items-center gap-3 no-underline', className)}>
      <DoorwayMark className="h-[36px] w-[28px] shrink-0 text-rose [&_path]:stroke-[2.4]" />
      <span className="flex flex-col leading-[1.1]">
        {/* The brand name is Latin on both pages. */}
        <span
          lang="en"
          className="font-latin text-[1.5rem] font-extrabold tracking-[-0.02em] whitespace-nowrap"
        >
          La Porta
        </span>
        <span className="mt-1 text-[0.78125rem] text-muted">{t('brandSub')}</span>
      </span>
    </Link>
  );
}
