'use client';

import type { Design, ImageRef } from '@la-porta/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { deleteDesignAction, saveDesignAction } from '@/app/actions';
import { DECORATION, photoSrc } from '@/lib/labels';

import { PhotoUpload } from './PhotoUpload';
import {
  bilingualProblem,
  Button,
  Card,
  Checkbox,
  EMPTY_TEXT,
  Field,
  Input,
  LocalizedFields,
  Notice,
  problemsResult,
  Select,
  toSlug,
  useAction,
} from './ui';

export function DesignForm({
  design,
  occasions,
  nextSort,
  uploadsEnabled,
  storefrontUrl,
}: {
  design: Design | null;
  occasions: { id: string; name: string }[];
  nextSort: number;
  uploadsEnabled: boolean;
  storefrontUrl: string;
}) {
  const router = useRouter();
  const creating = design === null;
  const [title, setTitle] = useState(design?.title ?? EMPTY_TEXT);
  const [slug, setSlug] = useState(design?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(!creating);
  const [decoration, setDecoration] = useState(design?.decoration ?? 'sugar');
  const [occasionIds, setOccasionIds] = useState<string[]>(design?.occasionIds ?? []);
  const [isMini, setIsMini] = useState(design?.isMini ?? false);
  const [isPublished, setIsPublished] = useState(design?.isPublished ?? true);
  const [sort, setSort] = useState(String(design?.sort ?? nextSort));
  const [image, setImage] = useState<ImageRef | null>(design?.image ?? null);
  const { pending, result, run, setResult } = useAction();
  const pendingPhoto = image?.review.status === 'pending';

  const save = () => {
    const problem = problemsResult([
      image ? null : 'الصورة: ارفع صورة التصميم أول.',
      bilingualProblem('العنوان', title),
      slug.trim() === '' ? 'الرابط (slug): فاضي، لازم يتعبّى.' : null,
      occasionIds.length === 0 ? 'المناسبات: اختار وحدة على الأقل.' : null,
    ]);
    if (problem || !image) {
      setResult(problem);
      return;
    }
    const record: Design = {
      id: design?.id ?? slug,
      slug,
      title,
      decoration,
      occasionIds,
      isMini,
      // Alt text follows the title, so it stays right when the title changes.
      image: { ...image, alt: title },
      sort: Number(sort),
      isPublished,
    };
    run(
      () => saveDesignAction(creating ? 'create' : 'update', record),
      () => {
        if (creating) router.push(`/designs/${record.id}`);
        else router.refresh();
      },
    );
  };

  const remove = () => {
    if (!design || !confirm(`حذف «${design.title.ar}» من المعرض نهائياً؟`)) return;
    run(
      () => deleteDesignAction(design.id),
      () => router.push('/designs'),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Card title="الصورة">
        {image && image.review.status === 'approved' && (
          <img
            src={photoSrc(image.src, storefrontUrl)}
            alt={title.ar}
            className="max-h-80 w-fit rounded-field object-contain"
          />
        )}
        {pendingPhoto && (
          <p className="bg-pre-soft rounded-field px-3 py-2 text-sm text-pre">
            هاي الصورة بانتظار موافقة المالك، فما بتنعرض بالموقع. ارفع صورة جديدة لنشر التصميم.
          </p>
        )}
        <PhotoUpload
          folder="designs"
          slug={slug}
          enabled={uploadsEnabled}
          label={image ? 'تغيير الصورة' : 'رفع صورة'}
          onUploaded={(photo) =>
            setImage({
              ...photo,
              alt: title,
              sourceAssetId: null,
              review: { status: 'approved', reasons: [] },
            })
          }
        />
      </Card>

      <Card title="المعلومات">
        <LocalizedFields
          label="العنوان"
          value={title}
          onChange={(value) => {
            setTitle(value);
            if (!slugEdited) setSlug(toSlug(value.en));
          }}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="الرابط (slug)">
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
          <Field label="نوع التزيين">
            {(id) => (
              <Select
                id={id}
                value={decoration}
                onChange={(e) => setDecoration(e.target.value as Design['decoration'])}
                options={DECORATION}
              />
            )}
          </Field>
          <Field label="الترتيب">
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
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">المناسبات (وحدة على الأقل)</legend>
          <div className="flex flex-wrap gap-4">
            {occasions.map((o) => (
              <Checkbox
                key={o.id}
                label={o.name}
                checked={occasionIds.includes(o.id)}
                onChange={(checked) =>
                  setOccasionIds((list) =>
                    checked ? [...list, o.id] : list.filter((id) => id !== o.id),
                  )
                }
              />
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-6">
          <Checkbox label="ميني كيك" checked={isMini} onChange={setIsMini} />
          <Checkbox
            label="منشور بالمعرض"
            checked={isPublished}
            onChange={setIsPublished}
            disabled={pendingPhoto}
          />
        </div>
      </Card>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-cream py-3">
        <Notice result={result} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={pending}>
            {pending ? 'عم يحفظ…' : creating ? 'إضافة التصميم' : 'حفظ التعديلات'}
          </Button>
          {!creating && (
            <Button variant="danger" onClick={remove} disabled={pending}>
              حذف التصميم
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
