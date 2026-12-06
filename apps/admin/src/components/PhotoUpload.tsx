'use client';

import { useRef, useState, useTransition } from 'react';

import { uploadPhotoAction } from '@/app/actions';

import { Button } from './ui';

export interface UploadedPhoto {
  src: string;
  width: number;
  height: number;
}

export function PhotoUpload({
  folder,
  slug,
  enabled,
  onUploaded,
  label = 'رفع صورة',
}: {
  folder: 'products' | 'designs';
  slug: string;
  enabled: boolean;
  onUploaded: (photo: UploadedPhoto) => void;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (!enabled) {
    return (
      <p className="text-xs text-muted">
        رفع الصور مش مفعّل بعد: بده مخزن Vercel Blob (BLOB_READ_WRITE_TOKEN و BLOB_PUBLIC_HOST).
      </p>
    );
  }

  const upload = (file: File) => {
    setError(null);
    startTransition(async () => {
      // The server reads the format and the size from the file itself.
      const form = new FormData();
      form.set('folder', folder);
      form.set('slug', slug);
      form.set('file', file);
      const result = await uploadPhotoAction(form);
      if (result.ok) onUploaded(result);
      else setError(result.error);
      if (input.current) input.current.value = '';
    });
  };

  return (
    <div className="flex flex-col gap-1">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload(file);
        }}
      />
      <Button
        variant="secondary"
        disabled={pending || !slug}
        onClick={() => input.current?.click()}
      >
        {pending ? 'عم ترفع…' : label}
      </Button>
      {!slug && <p className="text-xs text-muted">اكتب الرابط (slug) أول.</p>}
      {error && (
        <p role="alert" className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
