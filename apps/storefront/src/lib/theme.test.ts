// @vitest-environment node
import { DEFAULT_THEME, parseTheme, THEME_COOKIE, themeCookie } from './theme';

describe('parseTheme (decision 0016)', () => {
  it('accepts the two choices and nothing else', () => {
    expect(parseTheme('dark')).toBe('dark');
    expect(parseTheme('light')).toBe('light');
    for (const other of [undefined, null, '', 'Dark', 'system', 'dark"><script>', ' dark']) {
      expect(parseTheme(other)).toBeNull();
    }
  });
});

describe('themeCookie (decision 0019)', () => {
  it('shows night by default', () => {
    expect(DEFAULT_THEME).toBe('dark');
  });

  it('stores day for a year, for the whole site', () => {
    expect(themeCookie('light', { secure: false })).toBe(
      `${THEME_COOKIE}=light; Max-Age=31536000; Path=/; SameSite=Lax`,
    );
    expect(themeCookie('light', { secure: true })).toBe(
      `${THEME_COOKIE}=light; Max-Age=31536000; Path=/; SameSite=Lax; Secure`,
    );
  });

  it('clears the choice when the visitor goes back to night, the default', () => {
    expect(themeCookie('dark', { secure: true })).toBe(
      `${THEME_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax; Secure`,
    );
    expect(themeCookie('dark', { secure: false })).toBe(
      `${THEME_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax`,
    );
  });
});
