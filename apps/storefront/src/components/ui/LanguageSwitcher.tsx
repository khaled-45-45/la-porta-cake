'use client';

import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

/**
 * Switches to the other language on the same page: /ar/x ↔ /en/x, keeping the query, so
 * the custom-order form keeps its chosen design (?design=…). The query is carried as the
 * browser sent it; the page validates it again in the other language too.
 * (useSearchParams comes from next/navigation: search parameters are not language-specific.)
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations('LanguageSwitcher');
  const pathname = usePathname();
  const query = useSearchParams()?.toString() ?? '';
  const target = useLocale() === 'ar' ? 'en' : 'ar';

  return (
    <Link
      href={query ? `${pathname}?${query}` : pathname}
      locale={target}
      hrefLang={target}
      // Starts with the visible label, so voice-control users can say "EN" or "ع".
      aria-label={`${t('label')} – ${t('description')}`}
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center rounded-field bg-sand text-[0.9375rem] font-bold no-underline transition-colors hover:bg-line',
        className,
      )}
    >
      {/* The visible label is the other language's name, so it carries that language. */}
      <span lang={target} className={target === 'en' ? 'font-latin' : 'font-body'}>
        {t('label')}
      </span>
    </Link>
  );
}
