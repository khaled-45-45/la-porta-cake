'use server';

import { getTranslations } from 'next-intl/server';

import { DEFAULT_LOCALE, isLocale } from '@la-porta/domain/locale';

import { prepareCustomOrder, readCustomOrderForm } from '@/lib/custom-order';
import { uploadCustomOrderPhoto } from '@/lib/custom-order-photo';
import type { CustomOrderState } from '@/lib/custom-order-state';
import { getRepositories } from '@/lib/data';
import { whatsappOrderUrl } from '@/lib/whatsapp';

const PHOTO_ERRORS = {
  'too-large': 'CustomOrder.errors.photoTooLarge',
  'invalid-type': 'CustomOrder.errors.photoInvalid',
  'too-small': 'CustomOrder.errors.photoTooSmall',
  unavailable: 'CustomOrder.errors.photoUnavailable',
  failed: 'CustomOrder.errors.photoFailed',
} as const;

/**
 * Server action for the custom-order form. Validates the inquiry, optionally uploads a
 * reference photo to R2, and returns either localized errors or the WhatsApp link with
 * the prepared message (lib/custom-order.ts).
 */
export async function submitCustomOrder(
  locale: string,
  _previous: CustomOrderState,
  // Typed as unknown on purpose: a hand-made call can send anything here.
  form: unknown,
): Promise<CustomOrderState> {
  const language = isLocale(locale) ? locale : DEFAULT_LOCALE;
  const t = await getTranslations({ locale: language });
  const repositories = getRepositories();
  const state = await prepareCustomOrder(repositories, readCustomOrderForm(form), {
    locale: language,
    t: (key, values) => t(key, values),
  });
  if (state.status !== 'ready') return state;

  const photo = form instanceof FormData ? form.get('photo') : null;
  if (!(photo instanceof File) || photo.size === 0) return state;

  const upload = await uploadCustomOrderPhoto(photo);
  if (!upload.ok) {
    return {
      status: 'invalid',
      errors: { photo: t(PHOTO_ERRORS[upload.code]) },
      values: state.values,
      designUnavailable: state.designUnavailable,
    };
  }

  const settings = await repositories.site.getSettings();
  const message = `${state.message}\n${t('CustomOrder.message.photo')}: ${upload.url}`;
  return {
    ...state,
    message,
    whatsappUrl: whatsappOrderUrl(settings.whatsapp.number, message, { multiline: true }),
  };
}
