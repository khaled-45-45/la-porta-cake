'use client';

import { useRef, useState, useTransition } from 'react';

import { uploadPhotoAction } from '@/app/actions';

import { Button } from './ui';

export interface UploadedPhoto {
  src: string;
  width: number;
  height: number;
}

/** Reads the photo's size in the browser; the server checks it is within limits. */
function measure(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      reject(new Error('unreadable'));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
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
        رفع الصور مش مفعّل بعد: بده حساب Vercel Blob (BLOB_READ_WRITE_TOKEN).
      </p>
    );
  }

  const upload = (file: File) => {
    setError(null);
    startTransition(async () => {
      let size;
      try {
        size = await measure(file);
      } catch {
        setError('ما قدرنا نقرأ الصورة.');
        return;
      }
      const form = new FormData();
      form.set('folder', folder);
      form.set('slug', slug);
      form.set('width', String(size.width));
      form.set('height', String(size.height));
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
