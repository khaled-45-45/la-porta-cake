import 'server-only';

import { ForbiddenError, mustSetUpTwoStep, StoreError, type SessionUser } from '@la-porta/db';
import { revalidatePath } from 'next/cache';

import type { ActionResult } from './action-result';
import { translateIssue } from './issues';
import { refreshStorefront } from './revalidate';
import { getCurrentUser, TWO_STEP_FIRST } from './session';

const STORE_MESSAGES: Record<StoreError['code'], string> = {
  invalid: 'ما انحفظ، في حقول لازم تتصلّح:',
  exists: 'المعرّف أو الرابط (slug) مستخدم من قبل. اختار واحد ثاني.',
  'not-found': 'ما لقينا هذا العنصر. يمكن انحذف من شاشة ثانية.',
  'in-use': 'ما بنقدر نحذفه لأنه مستخدم بعناصر ثانية. انقلها أو احذفها أول.',
};

/**
 * Runs one dashboard change for the signed-in user, refreshes the dashboard and the
 * public site, and turns known errors into messages the form can show.
 */
export async function runAction(
  change: (user: SessionUser) => Promise<unknown>,
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: 'انتهت الجلسة. سجّل الدخول مرة ثانية.' };
  if (mustSetUpTwoStep(user)) return { ok: false, error: TWO_STEP_FIRST };
  try {
    await change(user);
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { ok: false, error: 'حسابك ما عنده صلاحية لهذا التعديل.' };
    }
    if (error instanceof StoreError) {
      return {
        ok: false,
        error: STORE_MESSAGES[error.code],
        issues: error.issues.map(translateIssue),
      };
    }
    if (error instanceof UserFacingError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: 'صار خطأ غير متوقع وما انحفظ التعديل. جرّب مرة ثانية.' };
  }
  revalidatePath('/', 'layout');
  const refreshed = await refreshStorefront();
  return refreshed
    ? { ok: true }
    : {
        ok: true,
        warning: 'انحفظ التعديل، بس الموقع ما تحدّث فوراً. رح يظهر بعد إعادة بناء الموقع.',
      };
}

/** An error whose message is already written for the dashboard user. */
export class UserFacingError extends Error {}
