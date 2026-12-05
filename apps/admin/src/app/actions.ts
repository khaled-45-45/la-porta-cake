'use server';

import { randomBytes } from 'node:crypto';

import {
  can,
  createUser,
  deleteCategory,
  deleteDesign,
  deleteOccasion,
  deleteProduct,
  ROLES,
  saveCategory,
  saveDesign,
  saveFaq,
  saveOccasion,
  saveProduct,
  saveSettings,
  signIn,
  signOut,
  StoreError,
  updateUser,
  type Mode,
} from '@la-porta/db';
import { slugSchema, UPLOADED_IMAGE_PATTERN } from '@la-porta/domain';
import { put } from '@vercel/blob';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import type { ActionResult } from '@/lib/action-result';
import { getDb } from '@/lib/db';
import { readAdminEnv } from '@/lib/env';
import { runAction, UserFacingError } from '@/lib/run-action';
import { getCurrentUser, SESSION_COOKIE } from '@/lib/session';

// Server actions are public endpoints: every argument is checked here or in @la-porta/db.

const modeSchema = z.enum(['create', 'update']);
const idArg = z.string().max(200);
const mode = (value: unknown): Mode => modeSchema.parse(value);

// ---------------------------------------------------------------- sign-in

export interface SignInState {
  error?: string;
  email?: string;
}

export async function signInAction(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '');
  const password = String(form.get('password') ?? '');
  const result = await signIn(getDb(), { email, password });
  if (!result.ok) {
    return {
      email,
      error:
        result.reason === 'locked'
          ? 'محاولات كثيرة غلط. استنى ربع ساعة وجرّب مرة ثانية.'
          : 'الإيميل أو كلمة السر غلط.',
    };
  }
  (await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: result.expiresAt,
  });
  redirect('/');
}

export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  await signOut(getDb(), jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
  redirect('/login');
}

// ---------------------------------------------------------------- content

export async function saveProductAction(m: unknown, input: unknown): Promise<ActionResult> {
  return runAction((user) => saveProduct(getDb(), user, input, mode(m)));
}
export async function deleteProductAction(id: unknown): Promise<ActionResult> {
  return runAction((user) => deleteProduct(getDb(), user, idArg.parse(id)));
}
export async function saveCategoryAction(m: unknown, input: unknown): Promise<ActionResult> {
  return runAction((user) => saveCategory(getDb(), user, input, mode(m)));
}
export async function deleteCategoryAction(id: unknown): Promise<ActionResult> {
  return runAction((user) => deleteCategory(getDb(), user, idArg.parse(id)));
}
export async function saveOccasionAction(m: unknown, input: unknown): Promise<ActionResult> {
  return runAction((user) => saveOccasion(getDb(), user, input, mode(m)));
}
export async function deleteOccasionAction(id: unknown): Promise<ActionResult> {
  return runAction((user) => deleteOccasion(getDb(), user, idArg.parse(id)));
}
export async function saveDesignAction(m: unknown, input: unknown): Promise<ActionResult> {
  return runAction((user) => saveDesign(getDb(), user, input, mode(m)));
}
export async function deleteDesignAction(id: unknown): Promise<ActionResult> {
  return runAction((user) => deleteDesign(getDb(), user, idArg.parse(id)));
}
export async function saveSettingsAction(input: unknown): Promise<ActionResult> {
  return runAction((user) => saveSettings(getDb(), user, input));
}
export async function saveFaqAction(input: unknown): Promise<ActionResult> {
  return runAction((user) => saveFaq(getDb(), user, input));
}

// ---------------------------------------------------------------- accounts

const newUserForm = z.object({
  email: z.string(),
  name: z.string(),
  role: z.enum(ROLES),
  password: z.string(),
});

export async function createUserAction(input: unknown): Promise<ActionResult> {
  return runAction(async (user) => {
    const data = newUserForm.parse(input);
    try {
      await createUser(getDb(), user, data);
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new UserFacingError('تأكد من الإيميل والاسم، وإنه كلمة السر 10 أحرف أو أكثر.');
      }
      if (error instanceof StoreError && error.code === 'exists') {
        throw new UserFacingError('في حساب بهذا الإيميل من قبل.');
      }
      throw error;
    }
  });
}

const userChanges = z.strictObject({
  role: z.enum(ROLES).optional(),
  isActive: z.boolean().optional(),
  password: z.string().optional(),
});

export async function updateUserAction(id: unknown, changes: unknown): Promise<ActionResult> {
  return runAction(async (user) => {
    try {
      await updateUser(getDb(), user, z.uuid().parse(id), userChanges.parse(changes));
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new UserFacingError('كلمة السر لازم تكون 10 أحرف أو أكثر.');
      }
      if (error instanceof Error && /own owner access/.test(error.message)) {
        throw new UserFacingError('ما بتقدر تشيل صلاحية المالك عن حسابك أو توقفه.');
      }
      throw error;
    }
  });
}

// ---------------------------------------------------------------- photos

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

export type UploadResult =
  { ok: true; src: string; width: number; height: number } | { ok: false; error: string };

/**
 * Stores a photo in the shop's Vercel Blob store and returns its public address.
 * The photo becomes part of the site only when the record that uses it is saved.
 */
export async function uploadPhotoAction(form: FormData): Promise<UploadResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.' };

  const folder = z.enum(['products', 'designs']).safeParse(form.get('folder'));
  const slug = slugSchema.safeParse(form.get('slug'));
  const width = z.coerce.number().int().min(200).max(10_000).safeParse(form.get('width'));
  const height = z.coerce.number().int().min(200).max(10_000).safeParse(form.get('height'));
  const file = form.get('file');
  if (!folder.success || !slug.success) {
    return { ok: false, error: 'اكتب رابط (slug) صحيح قبل رفع الصورة.' };
  }
  if (!can(user.role, folder.data === 'products' ? 'catalog.edit' : 'gallery.edit')) {
    return { ok: false, error: 'حسابك ما عنده صلاحية لهذا التعديل.' };
  }
  if (!(file instanceof File) || !PHOTO_TYPES[file.type]) {
    return { ok: false, error: 'الصورة لازم تكون JPG أو PNG أو WebP.' };
  }
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, error: 'الصورة أكبر من 4 ميغا.' };
  if (!width.success || !height.success) {
    return { ok: false, error: 'الصورة صغيرة كثير. لازم تكون 200 بكسل أو أكثر بكل اتجاه.' };
  }

  const { blobToken } = readAdminEnv();
  if (!blobToken) {
    return {
      ok: false,
      error: 'رفع الصور مش مفعّل: لازم BLOB_READ_WRITE_TOKEN من Vercel Blob بملف الإعدادات.',
    };
  }

  const pathname = `${folder.data}/${slug.data}-${randomBytes(4).toString('hex')}.${PHOTO_TYPES[file.type]}`;
  const blob = await put(pathname, file, {
    access: 'public',
    token: blobToken,
    contentType: file.type,
    addRandomSuffix: false,
  });
  if (!UPLOADED_IMAGE_PATTERN.test(blob.url)) {
    return { ok: false, error: 'انرفعت الصورة على عنوان غير متوقع، فما رح نستخدمها.' };
  }
  return { ok: true, src: blob.url, width: width.data, height: height.data };
}
