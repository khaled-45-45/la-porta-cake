/**
 * Design tokens of La Porta Cake. The day palette is taken unchanged from the approved
 * prototype (lp.css); the night palette (decision 0016) gives every colour the same role
 * on a dark page. globals.css defines the same values; a test keeps the two in sync.
 */
export const colors = {
  cream: '#f7efe8',
  paper: '#fffbf7',
  sand: '#ede0d5',
  blush: '#efd9d6',
  ink: '#0a0a0a',
  'ink-hover': '#2a2422',
  muted: '#5a504d',
  line: '#dfcfc3',
  rose: '#c98790',
  'rose-dark': '#b56e78',
  'rose-ink': '#8a4550',
  'rose-soft': '#e7b9bf',
  ok: '#2e6a3e',
  pre: '#8a570c',
  off: '#6b6360',
  white: '#ffffff',
  // Text on rose buttons: dark in both palettes.
  'on-rose': '#0a0a0a',
  // Footer (prototype .ft): text and rules on the ink background.
  'on-ink': '#e9e0da',
  'on-ink-muted': '#cfc4be',
  'on-ink-faint': '#a99e98',
  'ink-line': '#2b2523',
} as const;

export type ColorToken = keyof typeof colors;

/**
 * Night: the page, cards and sections turn dark and ink, the text colour, turns light, so
 * ink areas (dark buttons, selected chips, the CTA band) turn light with dark text, and
 * the on-ink colours and the two rose accents swap with them. Rose and rose-dark stay, with
 * dark text. The footer keeps the day palette (palette-day).
 */
export const nightColors: Record<ColorToken, string> = {
  cream: '#0e0c0b',
  paper: '#1a1615',
  sand: '#27201e',
  blush: '#3a2a2c',
  ink: '#f2e9e3',
  'ink-hover': '#d9cdc5',
  muted: '#b3a7a1',
  line: '#3b322e',
  rose: '#c98790',
  'rose-dark': '#b56e78',
  'rose-ink': '#e9a5b0',
  'rose-soft': '#8a4550',
  ok: '#73c48a',
  pre: '#e2a85a',
  off: '#a9a09c',
  white: '#ffffff',
  'on-rose': '#0a0a0a',
  'on-ink': '#2a2422',
  'on-ink-muted': '#514744',
  'on-ink-faint': '#685d59',
  'ink-line': '#d3c6bd',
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
  ['rose-ink', 'cream', 'eyebrow and meta text'],
  ['rose-ink', 'paper', 'meta text on cards'],
  ['paper', 'ink', 'dark buttons and footer text'],
  ['paper', 'ink-hover', 'dark buttons on hover'],
  ['on-rose', 'rose', 'text on rose buttons'],
  ['on-rose', 'rose-dark', 'text on rose buttons on hover'],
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
