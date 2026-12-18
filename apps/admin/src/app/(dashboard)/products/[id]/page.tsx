import { can, getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ProductForm } from '@/components/ProductForm';
import { getDb } from '@/lib/db';
import { readAdminEnv } from '@/lib/env';
import { photoUploads } from '@/lib/photo-uploads';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'تعديل منتج' };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser('catalog.edit');
  const { id } = await params;
  const { products, categories } = await getAdminContent(getDb());
  const product = products.find((p) => p.id === id);
  if (!product) notFound();
  const env = readAdminEnv();
  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-2xl">{product.name.ar}</h1>
        {product.isActive && (
          <a
            href={`${env.storefrontUrl}/ar/products/${product.slug}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-rose-ink underline"
          >
            صفحته بالموقع ↗
          </a>
        )}
      </header>
      <Link href="/products" className="text-sm text-muted underline">
        ← كل المنتجات
      </Link>
      <ProductForm
        product={product}
        categories={categories.map((c) => ({ id: c.id, name: c.name.ar }))}
        nextSort={product.sort}
        canEditPrices={can(user.role, 'catalog.prices')}
        canDelete={can(user.role, 'catalog.structure')}
        uploadsEnabled={photoUploads() !== undefined}
        storefrontUrl={env.storefrontUrl}
      />
    </div>
  );
}
