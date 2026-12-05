import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { SignInForm } from '@/components/SignInForm';
import { getCurrentUser } from '@/lib/session';

export const metadata: Metadata = { title: 'تسجيل الدخول' };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm rounded-card border border-line bg-paper p-6 shadow-sm">
        <h1 className="font-display text-2xl">لابورتا كيك</h1>
        <p className="mb-6 text-sm text-muted">لوحة التحكم. سجّل الدخول بحسابك.</p>
        <SignInForm />
      </div>
    </main>
  );
}
