import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';

import { CategoriesEditor } from '@/components/ListEditors';
import { getDb } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'الأقسام' };

export default async function CategoriesPage() {
  await requireUser('catalog.structure');
  const { categories } = await getAdminContent(getDb());
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">الأقسام</h1>
      <p className="text-sm text-muted">أقسام المتجر بالموقع. اضغط على قسم لتعديله.</p>
      <CategoriesEditor categories={categories} />
    </div>
  );
}
