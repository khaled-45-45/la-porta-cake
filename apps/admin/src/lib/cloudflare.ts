import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

/** The Worker's bindings that the dashboard uses (wrangler.jsonc, decision 0024). */
export interface DashboardBindings {
  /** Hyperdrive in front of the Neon database. */
  HYPERDRIVE?: { connectionString: string };
  /** The shop's photo bucket (decision 0023). */
  PHOTOS?: PhotoBucket;
}

/** The part of an R2 bucket binding that uploads use. */
export interface PhotoBucket {
  put(
    key: string,
    value: Uint8Array,
    options: { httpMetadata: { contentType: string; cacheControl: string }; sha256: string },
  ): Promise<unknown>;
}

/**
 * The current request's bindings, and its context object: a new one for every request, so
 * it can key what must not outlive the request. Only on Cloudflare (lib/platform.ts).
 */
export function cloudflareRequest(): { env: DashboardBindings; ctx: object } {
  const { env, ctx } = getCloudflareContext();
  return { env: env as DashboardBindings, ctx };
}
