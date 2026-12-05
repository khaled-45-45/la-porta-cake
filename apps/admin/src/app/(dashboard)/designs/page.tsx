import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getDb } from '@/lib/db';
import { readAdminEnv } from '@/lib/env';
import { DECORATION, labelOf, photoSrc } from '@/lib/labels';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'معرض التصاميم' };

export default async function DesignsPage() {
  await requireUser();
  const { designs } = await getAdminContent(getDb());
  const { storefrontUrl } = readAdminEnv();
  const published = designs.filter((d) => d.isPublished).length;
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl">معرض التصاميم</h1>
          <p className="text-sm text-muted">
            {published} منشور من أصل {designs.length}
          </p>
        </div>
        <Link href="/designs/new" className="rounded-field bg-ink px-4 py-2 text-sm text-white">
          + تصميم جديد
        </Link>
      </header>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {designs.map((d) => (
          <li key={d.id}>
            <Link
              href={`/designs/${d.id}`}
              className="flex h-full flex-col overflow-hidden rounded-card border border-line bg-paper hover:border-rose"
            >
              {d.image.review.status === 'approved' ? (
                <img
                  src={photoSrc(d.image.src, storefrontUrl)}
                  alt=""
                  loading="lazy"
                  className="aspect-[4/5] w-full object-cover"
                />
              ) : (
                <div className="grid aspect-[4/5] place-items-center bg-sand p-2 text-center text-xs text-muted">
                  صورة بانتظار الموافقة
                </div>
              )}
              <div className="flex flex-col gap-1 p-3">
                <span className="text-sm font-medium">{d.title.ar}</span>
                <span className="text-xs text-muted">
                  {labelOf(DECORATION, d.decoration)}
                  {d.isMini && ' · ميني'}
                  {!d.isPublished && ' · غير منشور'}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
