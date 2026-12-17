'use client';

import { useRef, useState, useTransition } from 'react';

import { uploadPhotoAction } from '@/app/actions';

import { Button } from './ui';

/** The longest side of an uploaded photo; the site shows photos at most about 1,200 wide. */
const LONG_SIDE = 2400;
const JPEG_QUALITY = 0.86;

/**
 * Phone photos are often bigger than the 4 MB the server takes, and carry hidden details
 * (where and when they were taken, which phone). The browser redraws the photo, turned
 * the way it is shown, at most 2,400 pixels on its long side, as a JPEG on white: the
 * hidden details are not copied. When the browser cannot read the file, it is sent as it
 * is and the server checks it as before.
 */
async function preparePhoto(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, LONG_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close();
      return file;
    }
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const jpeg = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
    );
    return jpeg ?? file;
  } catch {
    return file;
  }
}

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
        رفع الصور مش مفعّل بعد: بده مخزن الصور على Cloudflare R2 (إعدادات R2_* و PHOTOS_PUBLIC_HOST).
      </p>
    );
  }

  const upload = (file: File) => {
    setError(null);
    startTransition(async () => {
      // The server reads the format and the size from the file itself.
      const photo = await preparePhoto(file);
      const form = new FormData();
      form.set('folder', folder);
      form.set('slug', slug);
      form.set('file', photo, photo === file ? file.name : 'photo.jpg');
      const result = await uploadPhotoAction(form);
      // Only the photo itself: the forms add it to the record as it is, and the record's
      // rules refuse any other field (such as `ok`).
      if (result.ok) onUploaded({ src: result.src, width: result.width, height: result.height });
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
