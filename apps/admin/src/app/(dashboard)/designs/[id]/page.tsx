import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DesignForm } from '@/components/DesignForm';
import { getDb } from '@/lib/db';
import { readAdminEnv } from '@/lib/env';
import { photoUploads } from '@/lib/photo-uploads';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'تعديل تصميم' };

export default async function EditDesignPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser('gallery.edit');
  const { id } = await params;
  const { designs, occasions } = await getAdminContent(getDb());
  const design = designs.find((d) => d.id === id);
  if (!design) notFound();
  const env = readAdminEnv();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">{design.title.ar}</h1>
      <Link href="/designs" className="text-sm text-muted underline">
        ← كل التصاميم
      </Link>
      <DesignForm
        design={design}
        occasions={occasions.map((o) => ({ id: o.id, name: o.name.ar }))}
        nextSort={design.sort}
        uploadsEnabled={photoUploads() !== undefined}
        storefrontUrl={env.storefrontUrl}
      />
    </div>
  );
}
