import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';

import { DesignForm } from '@/components/DesignForm';
import { getDb } from '@/lib/db';
import { readAdminEnv } from '@/lib/env';
import { photoUploads } from '@/lib/photo-uploads';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'تصميم جديد' };

export default async function NewDesignPage() {
  await requireUser('gallery.edit');
  const { designs, occasions } = await getAdminContent(getDb());
  const env = readAdminEnv();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">تصميم جديد</h1>
      <DesignForm
        design={null}
        occasions={occasions.map((o) => ({ id: o.id, name: o.name.ar }))}
        nextSort={Math.max(-1, ...designs.map((d) => d.sort)) + 1}
        uploadsEnabled={photoUploads() !== undefined}
        storefrontUrl={env.storefrontUrl}
      />
    </div>
  );
}
