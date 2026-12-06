import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { SignInCodeForm } from '@/components/SignInCodeForm';
import { SignInForm } from '@/components/SignInForm';
import { CODE_COOKIE, getCurrentUser } from '@/lib/session';

export const metadata: Metadata = { title: 'تسجيل الدخول' };

const NOTICES: Record<string, string> = {
  expired: 'خلص وقت الرمز. سجّل الدخول من جديد.',
  locked: 'محاولات كثيرة غلط. استنى ربع ساعة وجرّب مرة ثانية.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  if (await getCurrentUser()) redirect('/');
  const codeStep = (await cookies()).has(CODE_COOKIE);
  const { notice } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm rounded-card border border-line bg-paper p-6 shadow-sm">
        <h1 className="font-display text-2xl">لابورتا كيك</h1>
        {codeStep ? (
          <>
            <p className="mb-6 text-sm text-muted">
              افتح تطبيق المصادقة على جوالك واكتب الرمز اللي ظاهر للابورتا كيك.
            </p>
            <SignInCodeForm />
          </>
        ) : (
          <>
            <p className="mb-6 text-sm text-muted">لوحة التحكم. سجّل الدخول بحسابك.</p>
            <SignInForm notice={notice ? NOTICES[notice] : undefined} />
          </>
        )}
      </div>
    </main>
  );
}
