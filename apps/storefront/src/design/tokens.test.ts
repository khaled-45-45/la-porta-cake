// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { colors, focusRingPairs, nightColors, textColorPairs } from './tokens';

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
  it('keep the prototype colours by day (lp.css)', () => {
    expect(colors).toMatchObject({
      cream: '#f7efe8',
      paper: '#fffbf7',
      sand: '#ede0d5',
      blush: '#efd9d6',
      ink: '#0a0a0a',
      muted: '#5a504d',
      line: '#dfcfc3',
      rose: '#c98790',
      'rose-dark': '#b56e78',
      'rose-ink': '#8a4550',
      'rose-soft': '#e7b9bf',
      ok: '#2e6a3e',
      pre: '#8a570c',
      off: '#6b6360',
      'on-ink': '#e9e0da',
      'on-ink-muted': '#cfc4be',
      'on-ink-faint': '#a99e98',
      'ink-line': '#2b2523',
    });
  });

  it('define the same day and night colours in globals.css and tokens.ts', () => {
    // Day on the page and wherever palette-day brings it back (the footer).
    expect(paletteIn(':root,\n.palette-day')).toEqual(colors);
    // Night when chosen with the switch, and from the device's setting: the same values.
    expect(paletteIn(":root[data-theme='dark']")).toEqual(nightColors);
    expect(paletteIn(":root:not([data-theme='light'])")).toEqual(nightColors);
    expect(Object.keys(nightColors).sort()).toEqual(Object.keys(colors).sort());
  });

  it('give utilities the palette variables, so a palette switch reaches every colour', () => {
    const utilities = [...css.matchAll(/--color-([a-z-]+): var\(--lp-([a-z-]+)\);/g)];
    expect(utilities.every(([, utility, palette]) => utility === palette)).toBe(true);
    expect(utilities.map(([, name]) => name).sort()).toEqual(Object.keys(colors).sort());
    // No colour is defined outside the palettes.
    expect(css).not.toMatch(/--color-[a-z-]+: #/);
  });

  it('turn night on from the switch or the device, and let the visitor keep day', () => {
    const flat = css.replace(/\s+/g, ' ');
    expect(flat).toContain(":root[data-theme='dark'] { color-scheme: dark;");
    expect(flat).toContain(
      "@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) { color-scheme: dark;",
    );
    expect(flat).toContain(':root, .palette-day { color-scheme: light;');
  });

  describe.each(palettes)('%s', (_, palette) => {
    it.each(textColorPairs)('%s on %s meets WCAG AA contrast (%s)', (text, background) => {
      expect(contrast(palette[text], palette[background])).toBeGreaterThanOrEqual(4.5);
    });

    it.each(focusRingPairs)('%s focus ring on %s reaches 3:1 (%s)', (ring, background) => {
      expect(contrast(palette[ring], palette[background])).toBeGreaterThanOrEqual(3);
    });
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

  it('would fail with ink text on rose buttons at night (regression guard)', () => {
    expect(contrast(nightColors.ink, nightColors.rose)).toBeLessThan(4.5);
  });
});
