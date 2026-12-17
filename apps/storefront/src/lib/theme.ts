/**
 * Night and day palettes (decisions 0016 and 0019). Night is the site's own look and shows
 * by default; day is the visitor's choice. The header switch stores that choice in a
 * first-party cookie, read on the server so the page arrives in the chosen palette: no
 * flash, no inline script.
 * Cross-cutting platform code: no framework imports, so the layout, the switch and tests
 * can all use it.
 */

export type Theme = 'light' | 'dark';

/** What the site shows when the visitor has not chosen (decision 0019). */
export const DEFAULT_THEME: Theme = 'dark';

/** The visitor's choice. Set and cleared in the browser only; the server never sets it. */
export const THEME_COOKIE = 'theme';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** The stored choice, or null for "the default". Anything else is ignored. */
export function parseTheme(value: string | null | undefined): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/**
 * The cookie that records a choice. Choosing the default clears the cookie, so only a
 * visitor who wants day carries one.
 */
export function themeCookie(choice: Theme, { secure }: { secure: boolean }) {
  const attributes = `Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
  return choice === DEFAULT_THEME
    ? `${THEME_COOKIE}=; Max-Age=0; ${attributes}`
    : `${THEME_COOKIE}=${choice}; Max-Age=${ONE_YEAR}; ${attributes}`;
}
