'use client';

import { useActionState } from 'react';

import { cancelSignInCodeAction, signInCodeAction, type CodeState } from '@/app/actions';

import { Button, Field, Input } from './ui';

/** The second sign-in step: the 6-digit code from the app, or a recovery code. */
export function SignInCodeForm() {
  const [state, action, pending] = useActionState<CodeState, FormData>(signInCodeAction, {});
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4">
        <Field
          label="الرمز"
          hint="6 أرقام من التطبيق. إذا ضاع الجوال، اكتب واحد من الرموز الاحتياطية."
        >
          {(id) => (
            <Input
              id={id}
              name="code"
              dir="ltr"
              autoComplete="one-time-code"
              inputMode="text"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={20}
              required
              autoFocus
            />
          )}
        </Field>
        {state.error && (
          <p role="alert" className="bg-danger-soft text-danger rounded-field px-3 py-2 text-sm">
            {state.error}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? 'لحظة…' : 'تأكيد'}
        </Button>
      </form>
      <form action={cancelSignInCodeAction}>
        <button type="submit" className="text-sm text-muted underline">
          رجوع لكلمة السر
        </button>
      </form>
    </div>
  );
}
