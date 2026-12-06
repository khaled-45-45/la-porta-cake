'use client';

import { useActionState } from 'react';

import { signInAction, type SignInState } from '@/app/actions';

import { Button, Field, Input } from './ui';

export function SignInForm({ notice }: { notice?: string }) {
  const [state, action, pending] = useActionState<SignInState, FormData>(signInAction, {
    error: notice,
  });
  return (
    <form action={action} className="flex flex-col gap-4">
      <Field label="الإيميل">
        {(id) => (
          <Input
            id={id}
            name="email"
            type="email"
            dir="ltr"
            autoComplete="username"
            required
            defaultValue={state.email}
          />
        )}
      </Field>
      <Field label="كلمة السر">
        {(id) => (
          <Input
            id={id}
            name="password"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            required
          />
        )}
      </Field>
      {state.error && (
        <p role="alert" className="bg-danger-soft text-danger rounded-field px-3 py-2 text-sm">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? 'لحظة…' : 'دخول'}
      </Button>
    </form>
  );
}
