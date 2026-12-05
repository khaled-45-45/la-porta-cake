import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';

import { FaqEditor } from '@/components/FaqEditor';
import { getDb } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'الأسئلة الشائعة' };

export default async function FaqPage() {
  await requireUser('site.faq');
  const { faq } = await getAdminContent(getDb());
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">الأسئلة الشائعة</h1>
      <p className="text-sm text-muted">سؤال بدون جواب ما بيظهر جوابه لحد ما تكتبه.</p>
      <FaqEditor faq={faq} />
    </div>
  );
}
