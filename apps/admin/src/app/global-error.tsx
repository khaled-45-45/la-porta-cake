'use client';

import './globals.css';

import { useEffect } from 'react';

import { reportRenderError } from '@/lib/monitoring';

import { plexSansArabic, reemKufi } from './fonts';

/**
 * Last-resort error page: replaces the whole dashboard when a page fails to draw. The
 * error goes to Sentry when monitoring is on (decision 0018).
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportRenderError(error), [error]);

  return (
    <html lang="ar" dir="rtl" className={`${reemKufi.variable} ${plexSansArabic.variable}`}>
      <body className="min-h-dvh antialiased">
        <title>صار خطأ · لوحة التحكم</title>
        <main className="grid min-h-dvh place-items-center p-4">
          <div className="w-full max-w-sm rounded-card border border-line bg-paper p-6 text-center shadow-sm">
            <h1 className="font-display text-2xl">صار خطأ</h1>
            <p className="mb-6 text-sm text-muted">ما قدرنا نعرض هالصفحة.</p>
            <button
              type="button"
              onClick={() => retry()}
              className="font-semibold underline underline-offset-4"
            >
              جرّب مرة ثانية
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
