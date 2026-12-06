// @vitest-environment node
import { parseTheme, THEME_COOKIE, themeCookie } from './theme';

describe('parseTheme (decision 0016)', () => {
  it('accepts the two choices and nothing else', () => {
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('light')).toBe('light');
    for (const other of [undefined, null, '', 'Dark', 'system', 'dark"><script>', ' dark']) {
      expect(parseTheme(other)).toBeNull();
    }
  });
});

describe('themeCookie', () => {
  it('stores a choice that differs from the device for a year, for the whole site', () => {
    expect(themeCookie('dark', 'light', { secure: false })).toBe(
      `${THEME_COOKIE}=dark; Max-Age=31536000; Path=/; SameSite=Lax`,
    );
    expect(themeCookie('light', 'dark', { secure: true })).toBe(
      `${THEME_COOKIE}=light; Max-Age=31536000; Path=/; SameSite=Lax; Secure`,
    );
  });

  it('clears the choice when it matches the device, so the site follows the device again', () => {
    expect(themeCookie('dark', 'dark', { secure: true })).toBe(
      `${THEME_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax; Secure`,
    );
    expect(themeCookie('light', 'light', { secure: false })).toBe(
      `${THEME_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`,
    );
  });
});
