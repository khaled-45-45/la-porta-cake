'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';

import { MoonIcon } from '@/components/icons';
import { cn } from '@/lib/cn';
import type { Theme } from '@/lib/theme';
import { parseTheme, themeCookie } from '@/lib/theme';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** The device setting; day where the browser cannot tell (no matchMedia). */
const deviceTheme = (): Theme => (window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light');

/** What the page shows now: the visitor's choice on <html>, or else the device's. */
const shownTheme = (): Theme =>
  parseTheme(document.documentElement.dataset.theme ?? null) ?? deviceTheme();

/** Follows both the device setting and a choice made in another switch on the page. */
function subscribe(onChange: () => void) {
  const media = window.matchMedia?.(DARK_QUERY);
  media?.addEventListener('change', onChange);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => {
    media?.removeEventListener('change', onChange);
    observer.disconnect();
  };
}

interface ThemeToggleProps {
  /** The choice the server read from the cookie; null while the site follows the device. */
  initial: Theme | null;
  className?: string;
}

/**
 * Night mode on or off (decision 0016): a toggle button, pressed while night mode shows.
 * Its name stays the same; aria-pressed says the state. Choosing what the device already
 * shows clears the stored choice, so the site follows the device again.
 */
export function ThemeToggle({ initial, className }: ThemeToggleProps) {
  const t = useTranslations('Theme');
  // The server cannot know the device setting: until hydration it assumes day unless the
  // visitor chose night. The palette itself never waits for this: CSS applies it.
  const theme = useSyncExternalStore(subscribe, shownTheme, () => initial ?? 'light');
  const night = theme === 'dark';

  const toggle = () => {
    const choice: Theme = night ? 'light' : 'dark';
    const device = deviceTheme();
    const root = document.documentElement;
    if (choice === device) delete root.dataset.theme;
    else root.dataset.theme = choice;
    document.cookie = themeCookie(choice, device, {
      secure: window.location.protocol === 'https:',
    });
  };

  return (
    <button
      type="button"
      aria-pressed={night}
      onClick={toggle}
      className={cn(
        'inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill text-ink hover:bg-paper',
        className,
      )}
    >
      {/* Drawn from the palette, so it is right before hydration too: filled at night. */}
      <MoonIcon className="size-5 fill-night" />
      <span className="sr-only">{t('night')}</span>
    </button>
  );
}
