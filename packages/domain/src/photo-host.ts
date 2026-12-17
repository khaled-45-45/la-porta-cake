/**
 * The public address of the shop's photo store (decision 0023), named by the
 * PHOTOS_PUBLIC_HOST setting: the custom domain of its Cloudflare R2 bucket, such as
 * images.laportacake.com. Only photos from this host are saved by the dashboard and shown
 * by the storefront's image optimizer; any other host is refused.
 *
 * No imports, so next.config.ts can use it too.
 */
export const PHOTO_HOST_PATTERN =
  /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/**
 * Reads PHOTOS_PUBLIC_HOST: the host alone or its https address
 * ("https://images.laportacake.com/"). Undefined when not set; throws when it is not a
 * plain host name (no path, port, user or IP address).
 */
export function parsePhotoHost(value: string | undefined): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  const host = raw
    .replace(/^https:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  if (!PHOTO_HOST_PATTERN.test(host)) {
    throw new Error('PHOTOS_PUBLIC_HOST must be a host name, such as images.laportacake.com.');
  }
  return host;
}

/** True when `src` is a full https address on the given host (false for /images/... paths). */
export function isOnPhotoHost(src: string, host: string | undefined): boolean {
  if (!host || !src.startsWith('https://')) return false;
  try {
    const url = new URL(src);
    return url.hostname === host && url.port === '' && url.username === '' && url.password === '';
  } catch {
    return false;
  }
}
