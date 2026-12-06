import { can, getAdminContent, listAudit } from '@la-porta/db';
import Link from 'next/link';

import { getDb } from '@/lib/db';
import { auditDetail } from '@/lib/labels';
import { requireUser } from '@/lib/session';

const ENTITY: Record<string, string> = {
  product: 'منتج',
  category: 'قسم',
  design: 'تصميم',
  occasion: 'مناسبة',
  settings: 'إعدادات المحل',
  faq: 'الأسئلة الشائعة',
  user: 'حساب',
};
const ACTION: Record<string, string> = { create: 'إضافة', update: 'تعديل', delete: 'حذف' };

const dateFormat = new Intl.DateTimeFormat('ar-JO-u-nu-latn', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Amman',
});

function Stat({
  href,
  label,
  value,
  note,
}: {
  href: string;
  label: string;
  value: number;
  note?: string;
}) {
  return (
    <Link href={href} className="rounded-card border border-line bg-paper p-4 hover:border-rose">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-display text-3xl">{value}</p>
      {note && <p className="text-xs text-muted">{note}</p>}
    </Link>
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const user = await requireUser();
  const { denied } = await searchParams;
  const db = getDb();
  const content = await getAdminContent(db);
  const audit = can(user.role, 'audit.read') ? await listAudit(db, user, 15) : [];

  const active = content.products.filter((p) => p.isActive);
  const noPrice = active.filter((p) => !p.variants.some((v) => v.priceJod !== null)).length;
  const noPhoto = active.filter((p) => p.images.length === 0).length;
  const published = content.designs.filter((d) => d.isPublished).length;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl">أهلاً {user.name}</h1>
      {denied && (
        <p role="alert" className="bg-danger-soft text-danger rounded-field px-3 py-2 text-sm">
          حسابك ما عنده صلاحية لهذي الصفحة.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          href="/products"
          label="منتجات ظاهرة"
          value={active.length}
          note={`${content.products.length - active.length} مخفي`}
        />
        <Stat
          href="/products"
          label="منتجات بدون سعر"
          value={noPrice}
          note={noPhoto > 0 ? `و ${noPhoto} بدون صورة` : undefined}
        />
        <Stat
          href="/designs"
          label="تصاميم منشورة"
          value={published}
          note={`من أصل ${content.designs.length}`}
        />
      </div>
      {can(user.role, 'audit.read') && (
        <section className="rounded-card border border-line bg-paper">
          <h2 className="border-b border-line px-4 py-3 font-display text-lg">آخر التعديلات</h2>
          {audit.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">ما في تعديلات لسا.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {audit.map((entry) => (
                <li key={entry.id} className="flex flex-wrap justify-between gap-2 px-4 py-2">
                  <span>
                    {ACTION[entry.action]} {ENTITY[entry.entity] ?? entry.entity}{' '}
                    <span dir="ltr" className="text-muted">
                      {entry.entityId}
                    </span>
                    {entry.detail && (
                      <span className="text-muted"> ({auditDetail(entry.detail)})</span>
                    )}
                  </span>
                  <span className="text-muted">
                    {entry.userName ??
                      (entry.detail?.includes('command-line') ? 'سطر الأوامر' : 'حساب محذوف')}{' '}
                    · {dateFormat.format(entry.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
