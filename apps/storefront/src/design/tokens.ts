/**
 * Design tokens of La Porta Cake (redesign 2026-12, decision 0019). globals.css defines the
 * same values; a test keeps the two in sync.
 *
 * Night is the default look: the day palette in the dark (owner, 2026-12-18): a deep rose
 * page, wine panels, pale pink text and a pink accent. Day, the visitor's choice, is the "vitrine": a warm cream page, white cards, rosy panels,
 * navy text and a cherry accent.
 *
 * The names are roles kept from the first design: cream = page, paper = cards and inputs,
 * sand = panels, blush = pink panels, ink = text and dark areas, rose = the accent of the
 * main actions.
 */
export const colors = {
  cream: '#fcf5f1',
  paper: '#ffffff',
  sand: '#f6e9e5',
  blush: '#f8e4e4',
  ink: '#162038',
  'ink-hover': '#2b3654',
  muted: '#525d77',
  line: '#ecdcd7',
  rose: '#c8203a',
  'rose-dark': '#a3172e',
  'rose-ink': '#ad1a32',
  'rose-soft': '#f2b8c1',
  ok: '#2e6a3e',
  pre: '#8a570c',
  off: '#5f6677',
  white: '#ffffff',
  // Text on cherry (rose) buttons.
  'on-rose': '#ffffff',
  // Footer and other deep areas: text and rules on the navy (ink) background.
  'on-ink': '#e6eaf2',
  'on-ink-muted': '#c5ccdb',
  'on-ink-faint': '#a3acc0',
  'ink-line': '#2e3a5a',
  // The crown and gate drawn round the top of the site: thin mauve lines, decoration only.
  gate: '#ab8f90',
  // Text laid on the photos' pink backdrop, the same in both palettes.
  'photo-ink': '#2b1d16',
  'photo-muted': '#5b4537',
  'photo-accent': '#6e3510',
} as const;

export type ColorToken = keyof typeof colors;

/**
 * Night, the default: every colour keeps its role on a ganache page. Ink, the text colour,
 * turns light, so ink areas (dark buttons, selected chips, the CTA band) turn light with
 * dark text, and the on-ink colours swap with them. The accent turns pink, with dark
 * text on it.
 */
export const nightColors: Record<ColorToken, string> = {
  cream: '#08080a',
  paper: '#0d0d0f',
  sand: '#16161a',
  blush: '#46283a',
  ink: '#fbeef0',
  'ink-hover': '#f0dde1',
  muted: '#c9aab2',
  line: '#27272c',
  rose: '#ee6f84',
  'rose-dark': '#e0566d',
  'rose-ink': '#f59aaa',
  'rose-soft': '#8c2a3c',
  ok: '#8bcb9c',
  pre: '#e8b060',
  off: '#b9a8ad',
  white: '#ffffff',
  'on-rose': '#22090f',
  'on-ink': '#2a1a20',
  'on-ink-muted': '#5e4550',
  'on-ink-faint': '#725763',
  'ink-line': '#e5cdd3',
  gate: '#ab8f90',
  'photo-ink': '#2b1d16',
  'photo-muted': '#5b4537',
  'photo-accent': '#6e3510',
};

/**
 * Deep areas at night (palette-deep: the footer, the shop-window strip, the occasion
 * card): ink turns near black and the text on it light, so they stay dark as they are by
 * day. Only these colours change; the rest is the night palette.
 */
export const deepNightOverrides = {
  ink: '#000000',
  'ink-hover': '#16161a',
  paper: '#fbeef0',
  muted: '#a3848d',
  'rose-soft': '#f59aaa',
  'on-ink': '#f6e6ea',
  'on-ink-muted': '#d6bcc3',
  'on-ink-faint': '#b89aa3',
  'ink-line': '#27272c',
} as const satisfies Partial<Record<ColorToken, string>>;

export const deepNightColors: Record<ColorToken, string> = {
  ...nightColors,
  ...deepNightOverrides,
};

/**
 * Text and background pairs the design uses for text. Each must reach WCAG AA (4.5:1),
 * in both palettes.
 * [text colour, background colour, where it is used]
 */
export const textColorPairs: readonly [ColorToken, ColorToken, string][] = [
  ['ink', 'cream', 'body text on the page background'],
  ['ink', 'paper', 'text on cards and inputs'],
  ['ink', 'sand', 'text on sand sections'],
  ['ink', 'blush', 'text in notes'],
  ['muted', 'cream', 'secondary text on the page background'],
  ['muted', 'paper', 'secondary text on cards'],
  ['muted', 'sand', 'secondary text on sand sections'],
  ['rose-ink', 'cream', 'eyebrow, meta text and prices'],
  ['rose-ink', 'paper', 'meta text on cards'],
  ['paper', 'ink', 'dark buttons and footer text'],
  ['paper', 'ink-hover', 'dark buttons on hover'],
  ['on-rose', 'rose', 'text on cherry buttons'],
  ['on-rose', 'rose-dark', 'text on cherry buttons on hover'],
  ['rose-ink', 'sand', 'links and prices on panels'],
  ['ok', 'paper', '"Ready" badge'],
  ['pre', 'paper', '"Preorder" badge'],
  ['off', 'paper', '"Unavailable" and "Seasonal" badges'],
  ['on-ink', 'ink', 'footer text'],
  ['on-ink-muted', 'ink', 'footer details and the CTA band'],
  ['on-ink-faint', 'ink', 'footer small print'],
  ['rose-soft', 'ink', 'footer links on hover'],
];

/**
 * Focus ring colours and the backgrounds they are drawn on, in both palettes. A focus
 * indicator needs 3:1 against what surrounds it (WCAG 1.4.11). The ring sits 3px outside
 * the focused element, so for an ink element on the page (dark buttons, the CTA band) the
 * page counts.
 * [ring colour, background colour, where]
 */
export const focusRingPairs: readonly [ColorToken, ColorToken, string][] = [
  ['rose-ink', 'cream', 'page background, including around the CTA band and dark buttons'],
  ['rose-ink', 'paper', 'cards, inputs and paper sections'],
  ['rose-ink', 'sand', 'sand sections and image frames'],
  ['rose-ink', 'blush', 'notes'],
  ['rose-soft', 'ink', 'footer and ink sections (focus-ring-on-dark)'],
];

/**
 * What deep areas draw on ink: text, links and focus rings. The day palette checks these
 * through textColorPairs; deepNightColors must meet them too.
 */
export const deepAreaTextPairs: readonly [ColorToken, ColorToken, string][] = [
  ['paper', 'ink', 'headings and links'],
  ['paper', 'ink-hover', 'the photo frame behind the occasion card text'],
  ['on-ink', 'ink', 'footer text'],
  ['on-ink-muted', 'ink', 'footer details and card text'],
  ['on-ink-faint', 'ink', 'footer small print'],
  ['rose-soft', 'ink', 'links on hover'],
  ['on-rose', 'rose', 'accent buttons'],
];

/**
 * The darkest backdrop behind the slideshow's words among the home photos (sampled from the
 * shown slides, 2026-12-09). The photo colours must stay readable on it.
 */
export const photoBackdrop = '#d7b2b5';

/** Photo text colours, each checked at WCAG AA on the photo backdrop. */
export const photoTextColors = [
  'photo-ink',
  'photo-muted',
  'photo-accent',
] as const satisfies readonly ColorToken[];
