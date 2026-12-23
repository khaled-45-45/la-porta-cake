import localFont from 'next/font/local';

// Self-hosted fonts (decision 0011). Each folder holds the font's SIL Open Font License.
// Preloading is off: fonts load when text uses them.
//
// The storefront uses Alexandria for body and small titles, and Reem Kufi (the
// dashboard's geometric Kufi) for display headings.
export const reemKufi = localFont({
  src: './reem-kufi/ReemKufi-Variable.ttf',
  variable: '--font-reem-kufi',
  weight: '400 700',
  display: 'swap',
  preload: false,
});

/** Body and small titles, Arabic and English. */
export const alexandria = localFont({
  src: [
    { path: './alexandria/Alexandria-Regular.ttf', weight: '400', style: 'normal' },
    { path: './alexandria/Alexandria-Medium.ttf', weight: '500', style: 'normal' },
    { path: './alexandria/Alexandria-Bold.ttf', weight: '700', style: 'normal' },
    { path: './alexandria/Alexandria-ExtraBold.ttf', weight: '800', style: 'normal' },
  ],
  variable: '--font-alexandria',
  display: 'swap',
  preload: false,
});

/** Class names that define the font CSS variables on <html>. */
export const fontVariables = `${alexandria.variable} ${reemKufi.variable}`;
