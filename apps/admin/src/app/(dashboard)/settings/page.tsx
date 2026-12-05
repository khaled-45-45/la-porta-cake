import { getAdminContent } from '@la-porta/db';
import type { Metadata } from 'next';

import { SettingsForm } from '@/components/SettingsForm';
import { getDb } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'إعدادات المحل' };

export default async function SettingsPage() {
  await requireUser('site.settings');
  const { settings } = await getAdminContent(getDb());
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">إعدادات المحل</h1>
      <SettingsForm settings={settings} />
    </div>
  );
}
