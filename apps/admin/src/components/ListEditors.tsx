'use client';

import type { Category, Occasion } from '@la-porta/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import {
  deleteCategoryAction,
  deleteOccasionAction,
  saveCategoryAction,
  saveOccasionAction,
} from '@/app/actions';
import type { ActionResult } from '@/lib/action-result';
import { LAYOUT } from '@/lib/labels';

import {
  Button,
  Card,
  EMPTY_TEXT,
  Field,
  Input,
  LocalizedFields,
  Notice,
  Select,
  bilingualProblem,
  problemsResult,
  toOptional,
  toSlug,
  useAction,
} from './ui';

/** One record: a collapsible form with save and delete. */
function RecordPanel({
  title,
  open,
  children,
  onSave,
  check,
  onDelete,
  saveLabel,
}: {
  title: string;
  open?: boolean;
  children: React.ReactNode;
  onSave: () => Promise<ActionResult>;
  /** Problems to fix before saving; nothing is sent while there are any. */
  check?: () => (string | null)[];
  onDelete?: { confirm: string; run: () => Promise<ActionResult> };
  saveLabel: string;
}) {
  const router = useRouter();
  const { pending, result, run, setResult } = useAction();
  const save = () => {
    const problem = problemsResult(check?.() ?? []);
    if (problem) setResult(problem);
    else run(onSave, () => router.refresh());
  };
  return (
    <details open={open} className="rounded-card border border-line bg-paper">
      <summary className="cursor-pointer px-4 py-3 font-medium">{title}</summary>
      <div className="flex flex-col gap-4 border-t border-line p-4">
        {children}
        <Notice result={result} />
        <div className="flex flex-wrap gap-2">
          <Button disabled={pending} onClick={save}>
            {pending ? 'عم يحفظ…' : saveLabel}
          </Button>
          {onDelete && (
            <Button
              variant="danger"
              disabled={pending}
              onClick={() => {
                if (confirm(onDelete.confirm)) run(onDelete.run, () => router.refresh());
              }}
            >
              حذف
            </Button>
          )}
        </div>
      </div>
    </details>
  );
}

function SlugAndSort({
  slug,
  sort,
  onSlug,
  onSort,
}: {
  slug: string;
  sort: string;
  onSlug: (value: string) => void;
  onSort: (value: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="الرابط (slug)">
        {(id) => <Input id={id} dir="ltr" value={slug} onChange={(e) => onSlug(e.target.value)} />}
      </Field>
      <Field label="الترتيب" hint="الأصغر بيطلع أول.">
        {(id) => (
          <Input
            id={id}
            type="number"
            min={0}
            dir="ltr"
            value={sort}
            onChange={(e) => onSort(e.target.value)}
          />
        )}
      </Field>
    </div>
  );
}

// ---------------------------------------------------------------- categories

function CategoryPanel({ category, nextSort }: { category: Category | null; nextSort: number }) {
  const creating = category === null;
  const [name, setName] = useState(category?.name ?? EMPTY_TEXT);
  const [description, setDescription] = useState(category?.description ?? EMPTY_TEXT);
  const [slug, setSlug] = useState(category?.slug ?? '');
  const [layout, setLayout] = useState(category?.layout ?? 'flavour-wall');
  const [sort, setSort] = useState(String(category?.sort ?? nextSort));

  const record = (): Category => ({
    id: category?.id ?? slug,
    slug,
    name,
    description: toOptional(description),
    layout,
    sort: Number(sort),
  });

  return (
    <RecordPanel
      title={creating ? '+ قسم جديد' : category.name.ar}
      saveLabel={creating ? 'إضافة القسم' : 'حفظ'}
      onSave={() => saveCategoryAction(creating ? 'create' : 'update', record())}
      check={() => [
        bilingualProblem('الاسم', name),
        bilingualProblem('الوصف', description, true),
        slug.trim() === '' ? 'الرابط (slug): فاضي، لازم يتعبّى.' : null,
      ]}
      onDelete={
        creating
          ? undefined
          : {
              confirm: `حذف قسم «${category.name.ar}»؟ لازم يكون فاضي من المنتجات.`,
              run: () => deleteCategoryAction(category.id),
            }
      }
    >
      <LocalizedFields
        label="الاسم"
        value={name}
        onChange={(value) => {
          setName(value);
          if (creating) setSlug(toSlug(value.en));
        }}
      />
      <LocalizedFields
        label="الوصف"
        value={description}
        onChange={setDescription}
        multiline
        optional
      />
      <SlugAndSort slug={slug} sort={sort} onSlug={setSlug} onSort={setSort} />
      <Field label="طريقة العرض">
        {(id) => (
          <Select
            id={id}
            value={layout}
            onChange={(e) => setLayout(e.target.value as Category['layout'])}
            options={LAYOUT}
          />
        )}
      </Field>
    </RecordPanel>
  );
}

export function CategoriesEditor({ categories }: { categories: Category[] }) {
  const nextSort = Math.max(-1, ...categories.map((c) => c.sort)) + 1;
  return (
    <div className="flex flex-col gap-3">
      {categories.map((c) => (
        <CategoryPanel key={`${c.id}-${c.sort}-${c.slug}`} category={c} nextSort={nextSort} />
      ))}
      <CategoryPanel key={`new-${categories.length}`} category={null} nextSort={nextSort} />
    </div>
  );
}

// ---------------------------------------------------------------- occasions

function OccasionPanel({ occasion, nextSort }: { occasion: Occasion | null; nextSort: number }) {
  const creating = occasion === null;
  const [name, setName] = useState(occasion?.name ?? EMPTY_TEXT);
  const [slug, setSlug] = useState(occasion?.slug ?? '');
  const [sort, setSort] = useState(String(occasion?.sort ?? nextSort));

  const record = (): Occasion => ({ id: occasion?.id ?? slug, slug, name, sort: Number(sort) });

  return (
    <RecordPanel
      title={creating ? '+ مناسبة جديدة' : occasion.name.ar}
      saveLabel={creating ? 'إضافة المناسبة' : 'حفظ'}
      onSave={() => saveOccasionAction(creating ? 'create' : 'update', record())}
      check={() => [
        bilingualProblem('الاسم', name),
        slug.trim() === '' ? 'الرابط (slug): فاضي، لازم يتعبّى.' : null,
      ]}
      onDelete={
        creating
          ? undefined
          : {
              confirm: `حذف مناسبة «${occasion.name.ar}»؟ لازم ما يكون في تصاميم عليها.`,
              run: () => deleteOccasionAction(occasion.id),
            }
      }
    >
      <LocalizedFields
        label="الاسم"
        value={name}
        onChange={(value) => {
          setName(value);
          if (creating) setSlug(toSlug(value.en));
        }}
      />
      <SlugAndSort slug={slug} sort={sort} onSlug={setSlug} onSort={setSort} />
    </RecordPanel>
  );
}

export function OccasionsEditor({ occasions }: { occasions: Occasion[] }) {
  const nextSort = Math.max(-1, ...occasions.map((o) => o.sort)) + 1;
  return (
    <Card>
      {occasions.map((o) => (
        <OccasionPanel key={`${o.id}-${o.sort}-${o.slug}`} occasion={o} nextSort={nextSort} />
      ))}
      <OccasionPanel key={`new-${occasions.length}`} occasion={null} nextSort={nextSort} />
    </Card>
  );
}
