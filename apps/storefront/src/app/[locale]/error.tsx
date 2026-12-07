'use client';

import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { Button, Container } from '@/components/ui';
import { reportRenderError } from '@/lib/monitoring';

/** Localized error page with a retry button. The error goes to Sentry when it is on. */
export default function LocaleError({ error, reset }: { error: unknown; reset: () => void }) {
  const t = useTranslations('Error');
  useEffect(() => reportRenderError(error), [error]);

  return (
    <main id="main" className="flex flex-1">
      <Container className="flex flex-col items-center justify-center gap-5 py-24 text-center">
        <h1 className="m-0 text-display-l">{t('title')}</h1>
        <p className="m-0 max-w-[34em] text-lede text-muted">{t('body')}</p>
        <Button onClick={reset} variant="dark">
          {t('retry')}
        </Button>
      </Container>
    </main>
  );
}
