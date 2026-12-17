'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

import { MoonIcon } from '@/components/icons';
import { cn } from '@/lib/cn';
import type { Theme } from '@/lib/theme';
import { DEFAULT_THEME, parseTheme, themeCookie } from '@/lib/theme';

/** What the page shows now: the visitor's choice on <html>, or else the default (night). */
const shownTheme = (): Theme =>
  parseTheme(document.documentElement.dataset.theme ?? null) ?? DEFAULT_THEME;

/** Follows a choice made in another switch on the page (header and menu). */
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

interface ThemeToggleProps {
  /** The choice the server read from the cookie; null while the site shows the default. */
  initial: Theme | null;
  className?: string;
}

/**
 * Night mode on or off (decisions 0016 and 0019): a toggle button, pressed while night
 * mode shows, which it does by default. Its name stays the same; aria-pressed says the
 * state. Going back to night clears the stored choice.
 */
export function ThemeToggle({ initial, className }: ThemeToggleProps) {
  const t = useTranslations('Theme');
  const theme = useSyncExternalStore(subscribe, shownTheme, () => initial ?? DEFAULT_THEME);
  const night = theme === 'dark';

  const toggle = () => {
    const choice: Theme = night ? 'light' : 'dark';
    const root = document.documentElement;
    if (choice === DEFAULT_THEME) delete root.dataset.theme;
    else root.dataset.theme = choice;
    document.cookie = themeCookie(choice, { secure: window.location.protocol === 'https:' });
  };

  return (
    <button
      type="button"
      aria-pressed={night}
      onClick={toggle}
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center rounded-field bg-sand text-ink transition-colors hover:bg-line',
        className,
      )}
    >
      {/* Drawn from the palette, so it is right before hydration too: filled at night. */}
      <MoonIcon className="size-5 fill-night" />
      <span className="sr-only">{t('night')}</span>
    </button>
  );
}
