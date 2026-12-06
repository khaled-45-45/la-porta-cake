/**
 * Day and night palettes (decision 0016). Without a choice the site follows the device
 * (prefers-color-scheme). The header switch stores a choice in a first-party cookie, read
 * on the server so the page arrives in the chosen palette: no flash, no inline script.
 * Cross-cutting platform code: no framework imports, so the layout, the switch and tests
 * can all use it.
 */

export type Theme = 'light' | 'dark';

/** The visitor's choice. Set and cleared in the browser only; the server never sets it. */
export const THEME_COOKIE = 'theme';

const ONE_YEAR = 60 * 60 * 24 * 365;

/** The stored choice, or null for "follow the device". Anything else is ignored. */
export function parseTheme(value: string | null | undefined): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/**
 * The cookie that records a choice. Choosing what the device already shows clears the
 * cookie, so the site follows the device again.
 */
export function themeCookie(choice: Theme, device: Theme, { secure }: { secure: boolean }) {
  const attributes = `Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
  return choice === device
    ? `${THEME_COOKIE}=; Max-Age=0; ${attributes}`
    : `${THEME_COOKIE}=${choice}; Max-Age=${ONE_YEAR}; ${attributes}`;
}
