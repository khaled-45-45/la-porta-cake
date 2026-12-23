import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

export interface PhotoBucket {
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView,
    options?: {
      httpMetadata?: { contentType?: string; cacheControl?: string };
      sha256?: string;
    },
  ): Promise<unknown>;
}

/** The Worker's bindings that the site's own code uses (wrangler.jsonc, decision 0025). */
export interface SiteBindings {
  /** Hyperdrive in front of the Neon database. */
  HYPERDRIVE?: { connectionString: string };
  /** R2 bucket for custom-order reference photos. */
  PHOTOS?: PhotoBucket;
}

/**
 * The current request's bindings, and its context object: a new one for every request, so
 * it can key what must not outlive the request. Only on Cloudflare (lib/platform.ts).
 */
export function cloudflareRequest(): { env: SiteBindings; ctx: object } {
  const { env, ctx } = getCloudflareContext();
  return { env: env as SiteBindings, ctx };
}
