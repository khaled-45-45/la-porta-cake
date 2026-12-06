import { listUsers } from '@la-porta/db';
import type { Metadata } from 'next';

import { UsersPanel } from '@/components/UsersPanel';
import { getDb } from '@/lib/db';
import { requireUser } from '@/lib/session';

export const metadata: Metadata = { title: 'الحسابات' };

export default async function UsersPage() {
  const me = await requireUser('users.manage');
  const users = await listUsers(getDb(), me);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">الحسابات</h1>
      <UsersPanel
        meId={me.id}
        users={users.map(({ id, email, name, role, isActive, twoStep }) => ({
          id,
          email,
          name,
          role,
          isActive,
          twoStep,
        }))}
      />
    </div>
  );
}
