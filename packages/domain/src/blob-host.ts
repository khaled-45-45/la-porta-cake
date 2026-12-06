/**
 * The shop's own Vercel Blob store (decision 0017), named by the BLOB_PUBLIC_HOST setting.
 * Only photos from this host are saved by the dashboard and shown by the storefront's image
 * optimizer; any other store, even another Vercel Blob store, is refused.
 *
 * No imports, so next.config.ts can use it too.
 */
export const BLOB_HOST_PATTERN = /^[a-z0-9]+\.public\.blob\.vercel-storage\.com$/;

/**
 * Reads BLOB_PUBLIC_HOST: the host alone or the store's base address, as Vercel shows it
 * ("https://abc123.public.blob.vercel-storage.com"). Undefined when not set; throws when
 * it is not a Vercel Blob public host.
 */
export function parseBlobHost(value: string | undefined): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  const host = raw
    .replace(/^https:\/\//i, '')
    .replace(/\/+$/, '')
    .toLowerCase();
  if (!BLOB_HOST_PATTERN.test(host)) {
    throw new Error(
      'BLOB_PUBLIC_HOST must be the Blob store host, such as abc123.public.blob.vercel-storage.com.',
    );
  }
  return host;
}

/** True when `src` is a full address on the given Blob host (false for /images/... paths). */
export function isOnBlobHost(src: string, host: string | undefined): boolean {
  if (!host || !src.startsWith('https://')) return false;
  try {
    return new URL(src).hostname === host;
  } catch {
    return false;
  }
}
