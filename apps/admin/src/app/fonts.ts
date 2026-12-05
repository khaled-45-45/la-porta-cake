import localFont from 'next/font/local';

// The storefront's self-hosted fonts (decision 0011), shared rather than copied.
export const reemKufi = localFont({
  src: '../../../storefront/src/fonts/reem-kufi/ReemKufi-Variable.ttf',
  variable: '--font-reem-kufi',
  weight: '400 700',
  display: 'swap',
});

export const plexSansArabic = localFont({
  src: [
    {
      path: '../../../storefront/src/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Regular.ttf',
      weight: '400',
    },
    {
      path: '../../../storefront/src/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Medium.ttf',
      weight: '500',
    },
    {
      path: '../../../storefront/src/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-SemiBold.ttf',
      weight: '600',
    },
  ],
  variable: '--font-plex-sans-arabic',
  display: 'swap',
});
