'use client';

import '@/app/globals.css';

import { useEffect } from 'react';

import { fontVariables } from '@/fonts';
import { reportRenderError } from '@/lib/monitoring';

/**
 * Last-resort error page: shown only when the locale layout itself fails, for example
 * when the database does not answer (an error inside a page shows [locale]/error.tsx).
 * It replaces the whole document, outside the language routes, so it has its own <html>
 * and says the same as the regular error page in Arabic first, then English. "Try again"
 * fetches the page again from the server.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportRenderError(error), [error]);

  return (
    <html lang="ar" dir="rtl" className={fontVariables}>
      <body>
        <title>صار خطأ · لابورتا كيك</title>
        <main className="mx-auto flex min-h-screen max-w-site flex-col items-center justify-center gap-4 px-5 text-center">
          <h1 className="m-0 text-display-l">صار خطأ</h1>
          <p className="m-0">ما قدرنا نعرض هالصفحة.</p>
          <p className="m-0" lang="en" dir="ltr">
            Something went wrong. We couldn’t show this page.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="font-semibold underline underline-offset-4"
          >
            جرّب مرة تانية · Try again
          </button>
        </main>
      </body>
    </html>
  );
}
