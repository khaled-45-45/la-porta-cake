'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { createUserAction, resetUserTwoStepAction, updateUserAction } from '@/app/actions';
import { labelOf, ROLE } from '@/lib/labels';

import { Button, Card, Field, Input, Notice, Select, useAction } from './ui';

export interface UserRow {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'staff';
  isActive: boolean;
  /** Signs in with a code from an authenticator app too. */
  twoStep: boolean;
}

function UserItem({ user, isMe }: { user: UserRow; isMe: boolean }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  const [password, setPassword] = useState('');
  const update = (changes: Parameters<typeof updateUserAction>[1]) =>
    run(
      () => updateUserAction(user.id, changes),
      () => {
        setPassword('');
        router.refresh();
      },
    );

  return (
    <li className="flex flex-col gap-3 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">
            {user.name} {isMe && <span className="text-xs text-muted">(أنت)</span>}
            {!user.isActive && (
              <span className="ms-2 rounded-full bg-sand px-2 py-0.5 text-xs text-muted">
                موقوف
              </span>
            )}
            <span className="ms-2 rounded-full bg-sand px-2 py-0.5 text-xs text-muted">
              {user.twoStep ? 'تحقق بخطوتين ✓' : 'بدون تحقق بخطوتين'}
            </span>
          </p>
          <p className="text-sm text-muted" dir="ltr">
            {user.email}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select
            aria-label={`صلاحية ${user.name}`}
            value={user.role}
            disabled={pending || isMe}
            onChange={(e) => update({ role: e.target.value as UserRow['role'] })}
            options={ROLE.map((r) => ({ value: r.value, label: r.label.split(':')[0]! }))}
            className="w-auto"
          />
          {!isMe && user.twoStep && (
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => {
                if (
                  confirm(
                    `إلغاء التحقق بخطوتين لـ«${user.name}»؟ استعمله إذا ضاع جواله. رح يطلع من كل الأجهزة، والمالك لازم يفعّله من جديد.`,
                  )
                ) {
                  run(
                    () => resetUserTwoStepAction(user.id),
                    () => router.refresh(),
                  );
                }
              }}
            >
              إلغاء التحقق بخطوتين
            </Button>
          )}
          {!isMe && (
            <Button
              variant={user.isActive ? 'danger' : 'secondary'}
              disabled={pending}
              onClick={() => update({ isActive: !user.isActive })}
            >
              {user.isActive ? 'إيقاف الحساب' : 'تفعيل الحساب'}
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="كلمة سر جديدة" className="min-w-56">
          {(id) => (
            <Input
              id={id}
              type="password"
              dir="ltr"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        <Button
          variant="secondary"
          disabled={pending || password.length === 0}
          onClick={() => update({ password })}
        >
          تغيير كلمة السر
        </Button>
      </div>
      <Notice result={result} />
    </li>
  );
}

export function UsersPanel({ users, meId }: { users: UserRow[]; meId: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState({ email: '', name: '', role: 'staff', password: '' });
  const { pending, result, run } = useAction();

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-card border border-line bg-paper">
        <ul className="divide-y divide-line">
          {users.map((u) => (
            <UserItem
              key={`${u.id}-${u.role}-${u.isActive}-${u.twoStep}`}
              user={u}
              isMe={u.id === meId}
            />
          ))}
        </ul>
      </section>

      <Card title="إضافة حساب">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الاسم">
            {(id) => (
              <Input
                id={id}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            )}
          </Field>
          <Field label="الإيميل">
            {(id) => (
              <Input
                id={id}
                type="email"
                dir="ltr"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              />
            )}
          </Field>
          <Field label="الصلاحية">
            {(id) => (
              <Select
                id={id}
                value={draft.role}
                onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                options={ROLE}
              />
            )}
          </Field>
          <Field label="كلمة سر مؤقتة" hint="10 أحرف أو أكثر. ابعتها للشخص بطريقة آمنة.">
            {(id) => (
              <Input
                id={id}
                type="password"
                dir="ltr"
                autoComplete="new-password"
                value={draft.password}
                onChange={(e) => setDraft({ ...draft, password: e.target.value })}
              />
            )}
          </Field>
        </div>
        <Notice result={result} />
        <div>
          <Button
            disabled={pending}
            onClick={() =>
              run(
                () => createUserAction(draft),
                () => {
                  setDraft({ email: '', name: '', role: 'staff', password: '' });
                  router.refresh();
                },
              )
            }
          >
            {pending ? 'عم يضيف…' : 'إضافة الحساب'}
          </Button>
        </div>
        <p className="text-xs text-muted">
          الصلاحيات: {labelOf(ROLE, 'owner')}. {labelOf(ROLE, 'staff')}.
        </p>
      </Card>
    </div>
  );
}
