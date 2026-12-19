import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

/** The Worker's bindings that the site's own code uses (wrangler.jsonc, decision 0025). */
export interface SiteBindings {
  /** Hyperdrive in front of the Neon database. */
  HYPERDRIVE?: { connectionString: string };
}

/**
 * The current request's bindings, and its context object: a new one for every request, so
 * it can key what must not outlive the request. Only on Cloudflare (lib/platform.ts).
 */
export function cloudflareRequest(): { env: SiteBindings; ctx: object } {
  const { env, ctx } = getCloudflareContext();
  return { env: env as SiteBindings, ctx };
}
