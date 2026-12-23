'use server';

import { randomBytes } from 'node:crypto';

import {
  can,
  cancelSignInCode,
  confirmTwoStepSetup,
  createUser,
  deleteCategory,
  deleteDesign,
  deleteOccasion,
  deleteProduct,
  mustSetUpTwoStep,
  renewRecoveryCodes,
  resetTwoStep,
  restartOwnTwoStep,
  ROLES,
  saveCategory,
  saveDesign,
  saveFaq,
  saveOccasion,
  saveProduct,
  saveSettings,
  signIn,
  signOut,
  startTwoStepSetup,
  StoreError,
  updateUser,
  verifySignInCode,
  type Mode,
} from '@la-porta/db';
import { isOnPhotoHost, slugSchema, UPLOADED_IMAGE_PATTERN } from '@la-porta/domain';
import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import type { ActionResult } from '@/lib/action-result';
import { clientAddress } from '@/lib/client-address';
import { getDb } from '@/lib/db';
import { readAdminEnv } from '@/lib/env';
import { readImageInfo } from '@/lib/image-info';
import { photoUploads } from '@/lib/photo-uploads';
import { foreignPhotos } from '@/lib/photos';
import { runAction, UserFacingError } from '@/lib/run-action';
import {
  CODE_COOKIE,
  cookieOptions,
  getCurrentUser,
  SECURITY_PATH,
  SESSION_COOKIE,
  TWO_STEP_FIRST,
} from '@/lib/session';

// Server actions are public endpoints: every argument is checked here or in @la-porta/db.

const modeSchema = z.enum(['create', 'update']);
const idArg = z.string().max(200);
const mode = (value: unknown): Mode => modeSchema.parse(value);

// ---------------------------------------------------------------- sign-in

export interface SignInState {
  error?: string;
  email?: string;
}

const TOO_MANY = 'محاولات كثيرة غلط. استنى ربع ساعة وجرّب مرة ثانية.';

export async function signInAction(_prev: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '');
  const password = String(form.get('password') ?? '');
  const address = clientAddress(await headers());
  const result = await signIn(getDb(), { email, password, address });
  const jar = await cookies();
  if (!result.ok) {
    if (result.reason === 'code') {
      // Right password: the same page now asks for the code from the app.
      jar.set(CODE_COOKIE, result.challenge, cookieOptions(result.expiresAt));
      redirect('/login');
    }
    return { email, error: result.reason === 'locked' ? TOO_MANY : 'الإيميل أو كلمة السر غلط.' };
  }
  jar.set(SESSION_COOKIE, result.token, cookieOptions(result.expiresAt));
  redirect('/');
}

export interface CodeState {
  error?: string;
}

export async function signInCodeAction(_prev: CodeState, form: FormData): Promise<CodeState> {
  const code = String(form.get('code') ?? '');
  const jar = await cookies();
  const result = await verifySignInCode(getDb(), {
    challenge: jar.get(CODE_COOKIE)?.value,
    code,
    address: clientAddress(await headers()),
  });
  if (!result.ok) {
    if (result.reason === 'invalid') {
      return { error: 'الرمز غلط أو انستخدم قبل. استنى الرمز الجاي بالتطبيق وجرّب.' };
    }
    jar.delete(CODE_COOKIE);
    redirect(result.reason === 'locked' ? '/login?notice=locked' : '/login?notice=expired');
  }
  jar.delete(CODE_COOKIE);
  jar.set(SESSION_COOKIE, result.token, cookieOptions(result.expiresAt));
  redirect('/');
}

/** "Back" from the code step to the password form. */
export async function cancelSignInCodeAction(): Promise<void> {
  const jar = await cookies();
  await cancelSignInCode(getDb(), jar.get(CODE_COOKIE)?.value);
  jar.delete(CODE_COOKIE);
  redirect('/login');
}

export async function signOutAction(): Promise<void> {
  const jar = await cookies();
  await signOut(getDb(), jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
  redirect('/login');
}

// ---------------------------------------------------------------- two-step sign-in

export type CodesResult = { ok: true; codes: string[] } | { ok: false; error: string };

const codeArg = z.string().max(50);
const WRONG_CODE = 'الرمز غلط. اكتب الرمز اللي ظاهر هسة بالتطبيق (6 أرقام).';

/** Shows a new QR code for the signed-in account. */
export async function startTwoStepAction(): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.' };
  try {
    await startTwoStepSetup(getDb(), user);
  } catch (error) {
    if (error instanceof StoreError) return { ok: false, error: 'التحقق بخطوتين مفعّل من قبل.' };
    throw error;
  }
  revalidatePath(SECURITY_PATH);
  return { ok: true };
}

/** Confirms setup with a code from the app; returns the recovery codes to show once. */
export async function confirmTwoStepAction(code: unknown): Promise<CodesResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.' };
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  try {
    const codes = await confirmTwoStepSetup(getDb(), user, codeArg.parse(code), token);
    return codes ? { ok: true, codes } : { ok: false, error: WRONG_CODE };
  } catch (error) {
    if (error instanceof StoreError || error instanceof z.ZodError) {
      return { ok: false, error: 'ابدأ التفعيل من جديد واقرأ رمز QR الجديد.' };
    }
    throw error;
  }
}

export async function renewRecoveryCodesAction(code: unknown): Promise<CodesResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.' };
  try {
    const result = await renewRecoveryCodes(getDb(), user, codeArg.parse(code));
    if (result === 'locked') return { ok: false, error: TOO_MANY };
    if (result === 'wrong') return { ok: false, error: WRONG_CODE };
    return { ok: true, codes: result };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: WRONG_CODE };
    if (error instanceof StoreError)
      return { ok: false, error: 'التحقق بخطوتين مش مفعّل لهذا الحساب.' };
    throw error;
  }
}

/** For a new phone: after a code from the old one, or a recovery code, setup starts again. */
export async function restartTwoStepAction(code: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.' };
  try {
    const result = await restartOwnTwoStep(getDb(), user, codeArg.parse(code));
    if (result === 'locked') return { ok: false, error: TOO_MANY };
    if (result === 'wrong') {
      return {
        ok: false,
        error: 'الرمز غلط. اكتب رمز التطبيق (6 أرقام) أو واحد من الرموز الاحتياطية.',
      };
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        ok: false,
        error: 'الرمز غلط. اكتب رمز التطبيق (6 أرقام) أو واحد من الرموز الاحتياطية.',
      };
    }
    if (error instanceof StoreError)
      return { ok: false, error: 'التحقق بخطوتين مش مفعّل لهذا الحساب.' };
    throw error;
  }
  revalidatePath(SECURITY_PATH);
  return { ok: true };
}

/** An owner turns off someone else's two-step sign-in, for a lost phone. */
export async function resetUserTwoStepAction(id: unknown): Promise<ActionResult> {
  return runAction((user) => resetTwoStep(getDb(), user, z.uuid().parse(id)));
}

// ---------------------------------------------------------------- content

/** Photos must be the shop's own (see lib/photos.ts). */
function checkPhotos(input: unknown) {
  const foreign = foreignPhotos(input, readAdminEnv().photoHost);
  if (foreign.length > 0) {
    throw new UserFacingError(
      `في صورة مش من مخزن صور المحل، فما انحفظ. ارفعها من جديد من هون: ${foreign.join('، ')}`,
    );
  }
}

export async function saveProductAction(m: unknown, input: unknown): Promise<ActionResult> {
  return runAction((user) => {
    checkPhotos(input);
    return saveProduct(getDb(), user, input, mode(m));
  });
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
  return runAction((user) => {
    checkPhotos(input);
    return saveDesign(getDb(), user, input, mode(m));
  });
}
export async function deleteDesignAction(id: unknown): Promise<ActionResult> {
  return runAction((user) => deleteDesign(getDb(), user, idArg.parse(id)));
}
export async function saveSettingsAction(input: unknown): Promise<ActionResult> {
  return runAction((user) => {
    checkPhotos(input);
    return saveSettings(getDb(), user, input);
  });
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
    try {
      const data = newUserForm.parse(input);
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
const MIN_SIDE = 200;
const MAX_SIDE = 10_000;

export type UploadResult =
  { ok: true; src: string; width: number; height: number } | { ok: false; error: string };

/**
 * Stores a photo in the shop's photo store (R2, decision 0023) and returns its public address.
 * The photo becomes part of the site only when the record that uses it is saved.
 *
 * Nothing the browser says about the file is trusted: the format and the size come from
 * the file's own bytes (lib/image-info.ts), and the stored type and extension follow them.
 */
export async function uploadPhotoAction(form: FormData): Promise<UploadResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.' };
  if (mustSetUpTwoStep(user)) return { ok: false, error: TWO_STEP_FIRST };

  const folder = z.enum(['products', 'designs']).safeParse(form.get('folder'));
  const slug = slugSchema.safeParse(form.get('slug'));
  const file = form.get('file');
  if (!folder.success || !slug.success) {
    return { ok: false, error: 'اكتب رابط (slug) صحيح قبل رفع الصورة.' };
  }
  if (!can(user.role, folder.data === 'products' ? 'catalog.edit' : 'gallery.edit')) {
    return { ok: false, error: 'حسابك ما عنده صلاحية لهذا التعديل.' };
  }
  if (!(file instanceof File)) return { ok: false, error: 'اختار صورة أول.' };
  if (file.size > MAX_PHOTO_BYTES) return { ok: false, error: 'الصورة أكبر من 4 ميغا.' };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = readImageInfo(bytes);
  if (!image) return { ok: false, error: 'الملف مش صورة JPG أو PNG أو WebP سليمة.' };
  if (image.width < MIN_SIDE || image.height < MIN_SIDE) {
    return { ok: false, error: 'الصورة صغيرة كثير. لازم تكون 200 بكسل أو أكثر بكل اتجاه.' };
  }
  if (image.width > MAX_SIDE || image.height > MAX_SIDE) {
    return { ok: false, error: 'الصورة كبيرة كثير. لازم تكون 10,000 بكسل أو أقل بكل اتجاه.' };
  }

  const uploads = photoUploads();
  if (!uploads) {
    return {
      ok: false,
      error:
        'رفع الصور مش مفعّل: لازم مخزن الصور (R2) و PHOTOS_PUBLIC_HOST. التفاصيل بملف docs/deployment.md.',
    };
  }

  const key = `${folder.data}/${slug.data}-${randomBytes(4).toString('hex')}.${image.extension}`;
  const src = `https://${uploads.host}/${key}`;
  // The address is built here, so this only guards against a slug or host the site's
  // rules would refuse later; checked before anything is stored.
  if (!UPLOADED_IMAGE_PATTERN.test(src) || !isOnPhotoHost(src, uploads.host)) {
    return { ok: false, error: 'عنوان الصورة مش مقبول. غيّر الرابط (slug) وجرّب مرة ثانية.' };
  }
  // Gives up after 20 seconds instead of keeping the form waiting when the store cannot be
  // reached (the hosting platform ends the request soon after anyway).
  try {
    await uploads.put(key, bytes, image.mime, AbortSignal.timeout(20_000));
  } catch (error) {
    console.error(error);
    return { ok: false, error: 'ما قدرنا نرفع الصورة على مخزن الصور. جرّب كمان شوي.' };
  }
  return { ok: true, src, width: image.width, height: image.height };
}
