import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';
import Link from 'next/link';

import { getDb } from '@/lib/db';
import { AVAILABILITY, labelOf } from '@/lib/labels';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'المنتجات' };

function priceSummary(prices: (number | null)[]) {
  const known = prices.filter((p): p is number => p !== null);
  if (known.length === 0) return 'عند الطلب';
  const min = Math.min(...known);
  return known.length === 1 ? `${min} د.أ` : `من ${min} د.أ`;
}

export default async function ProductsPage() {
  await requireUser();
  const { products, categories } = await getAdminContent(getDb());
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl">المنتجات والأسعار</h1>
        <Link href="/products/new" className="rounded-field bg-ink px-4 py-2 text-sm text-white">
          + منتج جديد
        </Link>
      </header>
      {categories.map((category) => {
        const inCategory = products.filter((p) => p.categoryId === category.id);
        return (
          <section key={category.id} className="rounded-card border border-line bg-paper">
            <h2 className="border-b border-line px-4 py-3 font-display text-lg">
              {category.name.ar} <span className="text-sm text-muted">({inCategory.length})</span>
            </h2>
            <ul className="divide-y divide-line">
              {inCategory.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/products/${p.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-cream"
                  >
                    <span className="font-medium">
                      {p.name.ar}
                      {!p.isActive && (
                        <span className="ms-2 rounded-full bg-sand px-2 py-0.5 text-xs text-muted">
                          مخفي
                        </span>
                      )}
                      {p.images.length === 0 && (
                        <span className="bg-pre-soft ms-2 rounded-full px-2 py-0.5 text-xs text-pre">
                          بدون صورة
                        </span>
                      )}
                    </span>
                    <span className="flex gap-4 text-sm text-muted">
                      <span>{labelOf(AVAILABILITY, p.availability)}</span>
                      <span>{priceSummary(p.variants.map((v) => v.priceJod))}</span>
                    </span>
                  </Link>
                </li>
              ))}
              {inCategory.length === 0 && (
                <li className="px-4 py-3 text-sm text-muted">ما في منتجات بهذا القسم.</li>
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
