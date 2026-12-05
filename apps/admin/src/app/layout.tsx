import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { plexSansArabic, reemKufi } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'لوحة التحكم · لابورتا كيك', template: '%s · لوحة التحكم' },
  robots: { index: false, follow: false },
};

/** The dashboard is in Arabic only, right to left. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${reemKufi.variable} ${plexSansArabic.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
