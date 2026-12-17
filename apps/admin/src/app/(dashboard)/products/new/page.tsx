import { can, getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';

import { ProductForm } from '@/components/ProductForm';
import { getDb } from '@/lib/db';
import { readAdminEnv } from '@/lib/env';
import { photoUploads } from '@/lib/photo-uploads';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'منتج جديد' };

export default async function NewProductPage() {
  const user = await requireUser('catalog.edit');
  const { products, categories } = await getAdminContent(getDb());
  const env = readAdminEnv();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">منتج جديد</h1>
      <ProductForm
        product={null}
        categories={categories.map((c) => ({ id: c.id, name: c.name.ar }))}
        nextSort={Math.max(-1, ...products.map((p) => p.sort)) + 1}
        canEditPrices={can(user.role, 'catalog.prices')}
        canDelete={false}
        uploadsEnabled={photoUploads() !== undefined}
        storefrontUrl={env.storefrontUrl}
      />
    </div>
  );
}
