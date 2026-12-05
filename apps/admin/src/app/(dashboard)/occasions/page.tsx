import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';

import { OccasionsEditor } from '@/components/ListEditors';
import { getDb } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'المناسبات' };

export default async function OccasionsPage() {
  await requireUser('gallery.edit');
  const { occasions } = await getAdminContent(getDb());
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">المناسبات</h1>
      <p className="text-sm text-muted">فلاتر معرض التصاميم (عيد ميلاد، تخرّج…).</p>
      <OccasionsEditor occasions={occasions} />
    </div>
  );
}
