import 'server-only';

import { onCloudflare } from './platform';

/**
 * Server-only settings. Read here, never with a NEXT_PUBLIC_ prefix, so they cannot
 * reach the browser.
 */
export type ServerEnv =
  | { dataSource: 'local' }
  /**
   * PostgreSQL, edited from the dashboard (decision 0017). On Cloudflare the HYPERDRIVE
   * binding holds the address instead (decision 0025), so `databaseUrl` is undefined there.
   */
  | { dataSource: 'db'; databaseUrl: string | undefined };

/**
 * Reads and checks the server settings. Fails with a clear message instead of
 * starting with an unusable configuration.
 */
export function readServerEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
  cloudflare = onCloudflare(),
): ServerEnv {
  const value = env.DATA_SOURCE?.trim() || 'local';

  if (value === 'local') return { dataSource: 'local' };
  if (value === 'db') {
    const databaseUrl = env.DATABASE_URL?.trim() || undefined;
    if (!databaseUrl && !cloudflare) {
      throw new Error('DATA_SOURCE=db needs DATABASE_URL. See .env.example.');
    }
    return { dataSource: 'db', databaseUrl };
  }
  throw new Error(`Unknown DATA_SOURCE "${value}". Use "local", "db" or leave it unset.`);
}

/**
 * The shared secret the dashboard sends to /api/revalidate after a change.
 * Undefined disables the endpoint.
 */
export function readRevalidateSecret(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  const secret = env.REVALIDATE_SECRET?.trim();
  if (!secret) return undefined;
  if (secret.length < 32) throw new Error('REVALIDATE_SECRET must be at least 32 characters.');
  return secret;
}
