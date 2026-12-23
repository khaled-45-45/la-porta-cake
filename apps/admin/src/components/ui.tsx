'use client';

import clsx from 'clsx';
import { useId, useState, useTransition, type ComponentProps, type ReactNode } from 'react';

import type { ActionResult } from '@/lib/action-result';

export interface LocalizedValue {
  ar: string;
  en: string;
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: (id: string) => ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

const fieldClass =
  'w-full rounded-field border border-line bg-white px-3 py-2 text-sm disabled:bg-sand disabled:text-muted';

export function Input(props: ComponentProps<'input'>) {
  return <input {...props} className={clsx(fieldClass, props.className)} />;
}

export function Textarea(props: ComponentProps<'textarea'>) {
  return <textarea rows={3} {...props} className={clsx(fieldClass, props.className)} />;
}

export function Select({
  options,
  ...props
}: ComponentProps<'select'> & { options: readonly { value: string; label: string }[] }) {
  return (
    <select {...props} className={clsx(fieldClass, props.className)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="inline-flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        className="size-4 accent-rose-dark"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

export function Button({
  variant = 'primary',
  ...props
}: ComponentProps<'button'> & { variant?: 'primary' | 'secondary' | 'danger' }) {
  return (
    <button
      type="button"
      {...props}
      className={clsx(
        'inline-flex min-h-11 cursor-pointer touch-manipulation items-center justify-center rounded-field px-4 py-2 text-sm font-medium transition select-none active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 sm:min-h-0',
        variant === 'primary' && 'bg-ink text-white hover:bg-ink-hover active:bg-ink-hover',
        variant === 'secondary' && 'border border-line bg-white hover:bg-sand active:bg-sand',
        variant === 'danger' &&
          'border-danger text-danger hover:bg-danger-soft active:bg-danger-soft border',
        props.className,
      )}
    />
  );
}

/** Arabic and English side by side. `optional` allows both to be empty (stored as null). */
export function LocalizedFields({
  label,
  value,
  onChange,
  multiline,
  optional,
  disabled,
}: {
  label: string;
  value: LocalizedValue;
  onChange: (value: LocalizedValue) => void;
  multiline?: boolean;
  optional?: boolean;
  disabled?: boolean;
}) {
  const Control = multiline ? Textarea : Input;
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2" disabled={disabled}>
      <legend className="sr-only">{label}</legend>
      <Field label={`${label} (عربي)${optional ? ' · اختياري' : ''}`}>
        {(id) => (
          <Control
            id={id}
            dir="rtl"
            value={value.ar}
            onChange={(e) => onChange({ ...value, ar: e.target.value })}
          />
        )}
      </Field>
      <Field label={`${label} (English)${optional ? ' · optional' : ''}`}>
        {(id) => (
          <Control
            id={id}
            dir="ltr"
            value={value.en}
            onChange={(e) => onChange({ ...value, en: e.target.value })}
          />
        )}
      </Field>
    </fieldset>
  );
}

export function Card({
  title,
  children,
  actions,
}: {
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="rounded-card border border-line bg-paper p-5">
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-display text-lg">{title}</h2>}
          {actions}
        </header>
      )}
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function Notice({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  if (result.ok) {
    return (
      <p role="status" className="bg-ok-soft rounded-field px-3 py-2 text-sm text-ok">
        {result.warning ?? 'انحفظ ✓ والموقع تحدّث.'}
      </p>
    );
  }
  return (
    <div role="alert" className="bg-danger-soft text-danger rounded-field px-3 py-2 text-sm">
      <p>{result.error}</p>
      {result.issues && result.issues.length > 0 && (
        <ul className="mt-1 list-inside list-disc">
          {result.issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Runs a server action and keeps its result for <Notice>. */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const run = (action: () => Promise<ActionResult>, onSuccess?: () => void) => {
    setResult(null);
    startTransition(async () => {
      const r = await action();
      setResult(r);
      if (r.ok) onSuccess?.();
    });
  };
  return { pending, result, run, setResult };
}

/** Lowercase letters, digits and single hyphens, as the site's addresses need. */
export function toSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Optional bilingual text: empty in both languages means "none". */
export function toOptional(value: LocalizedValue): LocalizedValue | null {
  return value.ar.trim() === '' && value.en.trim() === '' ? null : value;
}

export const EMPTY_TEXT: LocalizedValue = { ar: '', en: '' };

/**
 * Text on the site is shown in both languages, so it is filled in both or (when optional)
 * in neither. Returns what to tell the user, or null when the value is fine.
 */
export function bilingualProblem(
  label: string,
  value: LocalizedValue,
  optional = false,
): string | null {
  const ar = value.ar.trim() !== '';
  const en = value.en.trim() !== '';
  if (ar && en) return null;
  if (!ar && !en) return optional ? null : `${label}: اكتبه بالعربي والإنجليزي.`;
  const missing = ar ? 'بالإنجليزي' : 'بالعربي';
  return optional
    ? `${label}: اكتبه ${missing} كمان، أو امسحه من الثنتين.`
    : `${label}: اكتبه ${missing} كمان.`;
}

/** Shows the problems found before saving, in the same place as save errors. */
export function problemsResult(problems: (string | null)[]) {
  const issues = problems.filter((p): p is string => p !== null);
  return issues.length > 0
    ? { ok: false as const, error: 'ما انحفظ، في حقول لازم تتصلّح:', issues }
    : null;
}
