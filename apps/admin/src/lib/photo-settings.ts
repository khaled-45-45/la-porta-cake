/**
 * Settings of the shop's photo store (decision 0023): a Cloudflare R2 bucket, written to
 * through R2's S3-compatible API with an access key limited to that bucket.
 *
 * No server-only import: next.config.ts reads these at build time too, so a wrong value
 * stops the deploy instead of the live dashboard. Error messages name a setting, never
 * its value.
 */

export interface PhotoStore {
  /** The Cloudflare account id: 32 hexadecimal characters. It names the API's host. */
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

const NAMES = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'] as const;

const ACCOUNT_ID = /^[0-9a-f]{32}$/;
// R2 bucket names: 3 to 63 lowercase letters, digits and hyphens, not starting or ending
// with a hyphen.
const BUCKET = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
// Printable ASCII without spaces, as R2 shows its keys.
const KEY = /^[\x21-\x7e]{16,128}$/;

/**
 * Undefined when none of the R2_* settings is set (uploads stay off). Throws when only
 * some are set or one is malformed. The account id is checked strictly because the
 * request carrying the access key goes to the host built from it.
 */
export function readPhotoStore(
  env: Readonly<Record<string, string | undefined>>,
): PhotoStore | undefined {
  const values = NAMES.map((name) => env[name]?.trim() ?? '');
  if (values.every((value) => value === '')) return undefined;
  const missing = NAMES.filter((_, i) => values[i] === '');
  if (missing.length > 0) {
    throw new Error(`Photo uploads need all four R2 settings; missing: ${missing.join(', ')}.`);
  }
  const [accountId, accessKeyId, secretAccessKey, bucket] = values as [
    string,
    string,
    string,
    string,
  ];
  if (!ACCOUNT_ID.test(accountId.toLowerCase())) {
    throw new Error('R2_ACCOUNT_ID must be the 32-character Cloudflare account id.');
  }
  if (!BUCKET.test(bucket)) {
    throw new Error('R2_BUCKET must be the bucket name, such as laporta-photos.');
  }
  if (!KEY.test(accessKeyId)) throw new Error('R2_ACCESS_KEY_ID does not look like an R2 key.');
  if (!KEY.test(secretAccessKey)) {
    throw new Error('R2_SECRET_ACCESS_KEY does not look like an R2 key.');
  }
  return { accountId: accountId.toLowerCase(), accessKeyId, secretAccessKey, bucket };
}
