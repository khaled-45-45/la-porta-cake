'use client';

import type { ImageRef, Product, ProductVariant } from '@la-porta/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { deleteProductAction, saveProductAction } from '@/app/actions';
import { AVAILABILITY, photoSrc } from '@/lib/labels';

import { PhotoUpload } from './PhotoUpload';
import {
  Button,
  Card,
  Checkbox,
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

interface VariantDraft {
  id: string;
  label: { ar: string; en: string };
  servings: string;
  price: string;
  source: string;
  isDefault: boolean;
}

const toDraft = (v: ProductVariant): VariantDraft => ({
  id: v.id,
  label: v.label,
  servings: v.servings === null ? '' : String(v.servings),
  price: v.priceJod === null ? '' : String(v.priceJod),
  source: v.source ?? '',
  isDefault: v.isDefault,
});

const numberOrNull = (value: string) => (value.trim() === '' ? null : Number(value));

/** A size row the user added but never filled in. */
const isBlank = (v: VariantDraft) =>
  !v.id && [v.label.ar, v.label.en, v.servings, v.price, v.source].every((f) => f.trim() === '');

const fromDraft = (v: VariantDraft, index: number, all: VariantDraft[]): ProductVariant => ({
  // New sizes get an id from the English name, or "size-N" when that gives nothing usable.
  id:
    v.id ||
    (() => {
      const base = toSlug(v.label.en) || `size-${index + 1}`;
      const taken = all.some((o, i) => i !== index && (o.id || toSlug(o.label.en)) === base);
      return taken ? `${base}-${index + 1}` : base;
    })(),
  label: v.label,
  servings: numberOrNull(v.servings),
  priceJod: numberOrNull(v.price),
  source: v.source.trim() === '' ? null : v.source.trim(),
  isDefault: v.isDefault,
});

export function ProductForm({
  product,
  categories,
  nextSort,
  canEditPrices,
  canDelete,
  uploadsEnabled,
  storefrontUrl,
}: {
  product: Product | null;
  categories: { id: string; name: string }[];
  nextSort: number;
  canEditPrices: boolean;
  canDelete: boolean;
  uploadsEnabled: boolean;
  storefrontUrl: string;
}) {
  const router = useRouter();
  const creating = product === null;
  const [name, setName] = useState(product?.name ?? EMPTY_TEXT);
  const [slug, setSlug] = useState(product?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(!creating);
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? categories[0]?.id ?? '');
  const [description, setDescription] = useState(product?.description ?? EMPTY_TEXT);
  const [availability, setAvailability] = useState(product?.availability ?? 'ready');
  const [leadHours, setLeadHours] = useState(
    product?.prepLeadHours == null ? '' : String(product.prepLeadHours),
  );
  const [sort, setSort] = useState(String(product?.sort ?? nextSort));
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [variants, setVariants] = useState<VariantDraft[]>(product?.variants.map(toDraft) ?? []);
  const [images, setImages] = useState<ImageRef[]>(product?.images ?? []);
  const { pending, result, run, setResult } = useAction();

  const updateVariant = (index: number, change: Partial<VariantDraft>) =>
    setVariants((list) =>
      list.map((v, i) =>
        i === index ? { ...v, ...change } : change.isDefault ? { ...v, isDefault: false } : v,
      ),
    );

  const save = () => {
    const filled = variants.filter((v) => !isBlank(v));
    const problem = problemsResult([
      bilingualProblem('الاسم', name),
      bilingualProblem('الوصف', description, true),
      slug.trim() === '' ? 'الرابط (slug): فاضي، لازم يتعبّى.' : null,
      ...filled.flatMap((v, i) => [
        bilingualProblem(`الحجم ${i + 1}: اسم الحجم`, v.label),
        (v.price.trim() !== '' || v.servings.trim() !== '') && v.source.trim() === ''
          ? `الحجم ${i + 1}: اكتب مين أكّد السعر ومتى (المصدر).`
          : null,
      ]),
    ]);
    if (problem) {
      setResult(problem);
      return;
    }
    const record: Product = {
      id: product?.id ?? slug,
      slug,
      categoryId,
      name,
      description: toOptional(description),
      availability,
      prepLeadHours: numberOrNull(leadHours),
      variants: filled.map(fromDraft),
      images,
      sort: Number(sort),
      isActive,
    };
    run(
      () => saveProductAction(creating ? 'create' : 'update', record),
      () => {
        if (creating) router.push(`/products/${record.id}`);
        else {
          setVariants(filled);
          router.refresh();
        }
      },
    );
  };

  const remove = () => {
    if (
      !product ||
      !confirm(`حذف «${product.name.ar}» نهائياً؟ لإخفائه بس، شيل علامة «ظاهر بالموقع».`)
    ) {
      return;
    }
    run(
      () => deleteProductAction(product.id),
      () => router.push('/products'),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Card title="المعلومات">
        <LocalizedFields
          label="الاسم"
          value={name}
          onChange={(value) => {
            setName(value);
            if (!slugEdited) setSlug(toSlug(value.en));
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="الرابط (slug)"
            hint={
              creating
                ? 'بالإنجليزي، أحرف صغيرة وأرقام وشرطات. ما بيتغير بعد الحفظ.'
                : 'تغييره بيغيّر رابط صفحة المنتج.'
            }
          >
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugEdited(true);
                }}
              />
            )}
          </Field>
          <Field label="القسم">
            {(id) => (
              <Select
                id={id}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                options={categories.map((c) => ({ value: c.id, label: c.name }))}
              />
            )}
          </Field>
        </div>
        <LocalizedFields
          label="الوصف"
          value={description}
          onChange={setDescription}
          multiline
          optional
        />
      </Card>

      <Card title="التوفّر والعرض">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="التوفّر">
            {(id) => (
              <Select
                id={id}
                value={availability}
                onChange={(e) => setAvailability(e.target.value as Product['availability'])}
                options={AVAILABILITY}
              />
            )}
          </Field>
          <Field label="ساعات التحضير" hint="فاضي = المدة الافتراضية للمحل.">
            {(id) => (
              <Input
                id={id}
                type="number"
                min={1}
                dir="ltr"
                value={leadHours}
                onChange={(e) => setLeadHours(e.target.value)}
              />
            )}
          </Field>
          <Field label="الترتيب" hint="الأصغر بيطلع أول.">
            {(id) => (
              <Input
                id={id}
                type="number"
                min={0}
                dir="ltr"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              />
            )}
          </Field>
        </div>
        <Checkbox label="ظاهر بالموقع" checked={isActive} onChange={setIsActive} />
      </Card>

      <Card
        title="الأحجام والأسعار"
        actions={
          canEditPrices && (
            <Button
              variant="secondary"
              onClick={() =>
                setVariants((list) => [
                  ...list,
                  {
                    id: '',
                    label: EMPTY_TEXT,
                    servings: '',
                    price: '',
                    source: '',
                    isDefault: list.length === 0,
                  },
                ])
              }
            >
              + حجم
            </Button>
          )
        }
      >
        {!canEditPrices && <p className="text-sm text-muted">الأسعار بيعدّلها المالك بس.</p>}
        {variants.length === 0 && (
          <p className="text-sm text-muted">ما في أحجام. الموقع بيقول «السعر عند الطلب».</p>
        )}
        {variants.map((v, index) => (
          <fieldset
            key={index}
            disabled={!canEditPrices}
            className="flex flex-col gap-3 rounded-field border border-line p-3"
          >
            <legend className="px-1 text-xs text-muted">حجم {index + 1}</legend>
            <LocalizedFields
              label="اسم الحجم"
              value={v.label}
              onChange={(label) => updateVariant(index, { label })}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="السعر (دينار)" hint="لحد 3 خانات عشرية. فاضي = غير معروف.">
                {(id) => (
                  <Input
                    id={id}
                    inputMode="decimal"
                    dir="ltr"
                    value={v.price}
                    onChange={(e) => updateVariant(index, { price: e.target.value })}
                  />
                )}
              </Field>
              <Field label="عدد الأشخاص">
                {(id) => (
                  <Input
                    id={id}
                    type="number"
                    min={1}
                    dir="ltr"
                    value={v.servings}
                    onChange={(e) => updateVariant(index, { servings: e.target.value })}
                  />
                )}
              </Field>
              <Field label="المصدر" hint="مين أكّد السعر ومتى. مطلوب إذا في سعر.">
                {(id) => (
                  <Input
                    id={id}
                    value={v.source}
                    onChange={(e) => updateVariant(index, { source: e.target.value })}
                  />
                )}
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Checkbox
                label="الحجم الافتراضي"
                checked={v.isDefault}
                onChange={(isDefault) => updateVariant(index, { isDefault })}
              />
              <Button
                variant="danger"
                onClick={() => setVariants((list) => list.filter((_, i) => i !== index))}
              >
                حذف الحجم
              </Button>
            </div>
          </fieldset>
        ))}
      </Card>

      <Card title="الصور">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image, index) => (
            <li key={image.src} className="flex flex-col gap-2">
              {image.review.status === 'approved' ? (
                <img
                  src={photoSrc(image.src, storefrontUrl)}
                  alt={image.alt.ar}
                  className="aspect-[4/5] w-full rounded-field object-cover"
                />
              ) : (
                <div className="grid aspect-[4/5] place-items-center rounded-field bg-sand p-2 text-center text-xs text-muted">
                  بانتظار موافقة المالك على الصورة
                </div>
              )}
              <Button
                variant="danger"
                onClick={() => setImages((list) => list.filter((_, i) => i !== index))}
              >
                إزالة
              </Button>
            </li>
          ))}
        </ul>
        <PhotoUpload
          folder="products"
          slug={slug}
          enabled={uploadsEnabled}
          onUploaded={(photo) =>
            setImages((list) => [
              ...list,
              {
                ...photo,
                alt: { ar: name.ar || slug, en: name.en || slug },
                sourceAssetId: null,
                review: { status: 'approved', reasons: [] },
              },
            ])
          }
        />
      </Card>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-cream py-3">
        <Notice result={result} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={pending}>
            {pending ? 'عم يحفظ…' : creating ? 'إضافة المنتج' : 'حفظ التعديلات'}
          </Button>
          {!creating && canDelete && (
            <Button variant="danger" onClick={remove} disabled={pending}>
              حذف المنتج
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
