// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  colors,
  deepAreaTextPairs,
  deepNightColors,
  deepNightOverrides,
  focusRingPairs,
  nightColors,
  photoBackdrop,
  photoTextColors,
  textColorPairs,
} from './tokens';

const css = readFileSync(fileURLToPath(new URL('../app/globals.css', import.meta.url)), 'utf8');

/** The --lp-* colours declared in the rule that starts with `selector {`. */
function paletteIn(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const block = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--lp-([a-z-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value]),
  );
}

/** WCAG 2 relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const palettes = [
  ['day', colors],
  ['night', nightColors],
] as const;

describe('design tokens', () => {
  it('keep the vitrine colours by day', () => {
    expect(colors).toMatchObject({
      cream: '#fcf5f1',
      paper: '#ffffff',
      sand: '#f6e9e5',
      blush: '#f8e4e4',
      ink: '#162038',
      muted: '#525d77',
      line: '#ecdcd7',
      rose: '#c8203a',
      'rose-dark': '#a3172e',
      'rose-ink': '#ad1a32',
      'rose-soft': '#f2b8c1',
      ok: '#2e6a3e',
      pre: '#8a570c',
      off: '#5f6677',
      'on-rose': '#ffffff',
      'on-ink': '#e6eaf2',
      'on-ink-muted': '#c5ccdb',
      'on-ink-faint': '#a3acc0',
      'ink-line': '#2e3a5a',
    });
  });

  it('define the same day and night colours in globals.css and tokens.ts', () => {
    // Night is the page's own palette; day applies when the visitor chose it.
    expect(paletteIn(':root')).toEqual(nightColors);
    expect(paletteIn(":root[data-theme='light']")).toEqual(colors);
    // Deep areas at night change only the colours they draw with.
    expect(paletteIn(":root:not([data-theme='light']) .palette-deep")).toEqual(deepNightOverrides);
    expect(Object.keys(nightColors).sort()).toEqual(Object.keys(colors).sort());
  });

  it('give utilities the palette variables, so a palette switch reaches every colour', () => {
    const utilities = [...css.matchAll(/--color-([a-z-]+): var\(--lp-([a-z-]+)\);/g)];
    expect(utilities.every(([, utility, palette]) => utility === palette)).toBe(true);
    expect(utilities.map(([, name]) => name).sort()).toEqual(Object.keys(colors).sort());
    // No colour is defined outside the palettes.
    expect(css).not.toMatch(/--color-[a-z-]+: #/);
  });

  it('show night by default and day when the visitor chose it (decision 0019)', () => {
    const flat = css.replace(/\s+/g, ' ');
    expect(flat).toContain('/* Night: the default. */ :root { color-scheme: dark;');
    expect(flat).toContain(":root[data-theme='light'] { color-scheme: light;");
    // The device setting no longer decides.
    expect(css).not.toContain('prefers-color-scheme');
  });

  describe('deep areas at night', () => {
    it.each(deepAreaTextPairs)('%s on %s meets WCAG AA contrast (%s)', (text, background) => {
      expect(contrast(deepNightColors[text], deepNightColors[background])).toBeGreaterThanOrEqual(
        4.5,
      );
    });

    it('draw focus rings at 3:1 on their ink', () => {
      expect(contrast(deepNightColors['rose-soft'], deepNightColors.ink)).toBeGreaterThanOrEqual(3);
    });

    it('stay darker than the night page', () => {
      expect(luminance(deepNightColors.ink)).toBeLessThan(luminance(nightColors.cream));
    });
  });

  describe.each(palettes)('%s', (_, palette) => {
    it.each(textColorPairs)('%s on %s meets WCAG AA contrast (%s)', (text, background) => {
      expect(contrast(palette[text], palette[background])).toBeGreaterThanOrEqual(4.5);
    });

    it.each(focusRingPairs)('%s focus ring on %s reaches 3:1 (%s)', (ring, background) => {
      expect(contrast(palette[ring], palette[background])).toBeGreaterThanOrEqual(3);
    });
  });

  it.each(photoTextColors)('%s on the photos is readable in both palettes', (token) => {
    expect(colors[token]).toBe(nightColors[token]);
    expect(contrast(colors[token], photoBackdrop)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the night page dark and its text light', () => {
    expect(luminance(nightColors.cream)).toBeLessThan(0.01);
    expect(luminance(nightColors.ink)).toBeGreaterThan(0.7);
  });

  it('draws focus rings from --focus-ring, switched to rose-soft in ink areas', () => {
    expect(css).toContain('outline: 3px solid var(--focus-ring, var(--lp-rose-ink));');
    expect(css.replace(/\s+/g, ' ')).toContain(
      '@utility focus-ring-on-dark { --focus-ring: var(--lp-rose-soft); }',
    );
  });

  it('would fail with the old rose-ink ring on ink (regression guard)', () => {
    expect(contrast(colors['rose-ink'], colors.ink)).toBeLessThan(3);
  });

  it('would fail with navy text on cherry buttons (why on-rose is white by day)', () => {
    expect(contrast(colors.ink, colors.rose)).toBeLessThan(4.5);
  });

  it('would fail with white text on caramel buttons (why on-rose is dark at night)', () => {
    expect(contrast(colors.white, nightColors.rose)).toBeLessThan(4.5);
  });
});
