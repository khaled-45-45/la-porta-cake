import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

/** The Worker's bindings that the storefront's own code uses (wrangler.jsonc, decision 0025). */
export interface StorefrontBindings {
  /** Hyperdrive in front of the Neon database. */
  HYPERDRIVE?: { connectionString: string };
}

/**
 * The current request's bindings, and its context object: a new one for every request, so
 * it can key what must not outlive the request. Only on Cloudflare (lib/platform.ts).
 */
export function cloudflareRequest(): { env: StorefrontBindings; ctx: object } {
  const { env, ctx } = getCloudflareContext();
  return { env: env as StorefrontBindings, ctx };
}
