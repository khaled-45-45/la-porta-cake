import { can, mustSetUpTwoStep } from '@la-porta/db';
import type { ReactNode } from 'react';

import { signOutAction } from '@/app/actions';
import { Nav, type NavItem } from '@/components/Nav';
import { readAdminEnv } from '@/lib/env';
import { labelOf, ROLE } from '@/lib/labels';
import { requireSignedIn, SECURITY_PATH } from '@/lib/session';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  // Pages check permissions and send owners without two-step sign-in to set it up; until
  // then the menu shows only that page.
  const user = await requireSignedIn();
  const security: NavItem = { href: SECURITY_PATH, label: 'حماية الحساب' };
  const items: NavItem[] = mustSetUpTwoStep(user)
    ? [security]
    : [
        { href: '/', label: 'الرئيسية' },
        { href: '/products', label: 'المنتجات والأسعار' },
        ...(can(user.role, 'catalog.structure') ? [{ href: '/categories', label: 'الأقسام' }] : []),
        { href: '/designs', label: 'معرض التصاميم' },
        { href: '/occasions', label: 'المناسبات' },
        ...(can(user.role, 'site.settings') ? [{ href: '/settings', label: 'إعدادات المحل' }] : []),
        ...(can(user.role, 'site.faq') ? [{ href: '/faq', label: 'الأسئلة الشائعة' }] : []),
        ...(can(user.role, 'users.manage') ? [{ href: '/users', label: 'الحسابات' }] : []),
        security,
      ];
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:flex-row md:p-6">
      <aside className="flex shrink-0 flex-col gap-4 md:sticky md:top-6 md:h-fit md:w-56">
        <div>
          <p className="font-display text-xl">لابورتا كيك</p>
          <p className="text-xs text-muted">
            {user.name} · {labelOf(ROLE, user.role).split(':')[0]}
          </p>
        </div>
        <Nav items={items} />
        <div className="flex flex-col gap-2 text-sm">
          <a
            href={readAdminEnv().storefrontUrl}
            target="_blank"
            rel="noreferrer"
            className="text-rose-ink underline"
          >
            فتح الموقع ↗
          </a>
          <form action={signOutAction}>
            <button type="submit" className="text-muted underline">
              تسجيل الخروج
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
