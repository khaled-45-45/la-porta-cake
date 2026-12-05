import 'server-only';

import { readAdminEnv } from './env';

/**
 * Asks the storefront to rebuild its pages from the database (decision 0017).
 * Returns false when it could not be reached; the change is saved either way.
 */
export async function refreshStorefront(): Promise<boolean> {
  const { storefrontUrl, revalidateSecret } = readAdminEnv();
  if (!revalidateSecret) return false;
  try {
    const response = await fetch(`${storefrontUrl}/api/revalidate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${revalidateSecret}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
