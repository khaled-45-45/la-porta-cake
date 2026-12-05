const RECORD_PATH = /^\/(ar|en)\/(products|our-work|shop)\/([^/]+)\/?$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Product, design and category pages can be built on their first visit (decision 0017),
 * so an address that is not a valid slug must never reach them: a prebuilt page could
 * otherwise answer it, for example `KITKAT-CAKE` on a case-insensitive file system.
 * Returns the locale whose "page not found" to show, or null when the path is fine.
 */
export function invalidRecordPath(pathname: string): string | null {
  const match = RECORD_PATH.exec(pathname);
  if (!match) return null;
  let slug: string;
  try {
    slug = decodeURIComponent(match[3]!);
  } catch {
    return match[1]!;
  }
  return SLUG.test(slug) ? null : match[1]!;
}
