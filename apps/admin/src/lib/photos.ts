import { isOnPhotoHost } from '@la-porta/domain';

/**
 * Photo addresses in a product or design sent by a form that are not the shop's: a full
 * address outside the shop's photo store (PHOTOS_PUBLIC_HOST). The form is not trusted, so
 * this is checked on the server before saving. Repository photos (/images/...) and
 * pending ones are checked by the domain rules as usual.
 */
export function foreignPhotos(input: unknown, photoHost: string | undefined): string[] {
  const found: string[] = [];
  const visit = (value: unknown, depth: number) => {
    if (depth > 6 || value === null || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
      return;
    }
    for (const [key, item] of Object.entries(value)) {
      if (key === 'src' && typeof item === 'string') {
        if (/^[a-z][a-z0-9+.-]*:/i.test(item) && !isOnPhotoHost(item, photoHost)) found.push(item);
      } else {
        visit(item, depth + 1);
      }
    }
  };
  visit(input, 0);
  return found;
}
