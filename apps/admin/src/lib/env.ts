import 'server-only';

export interface AdminEnv {
  databaseUrl: string;
  /** Where the public site runs; used to show its photos and to refresh its pages. */
  storefrontUrl: string;
  /** Shared with the storefront's /api/revalidate. Without it the site refreshes on rebuild only. */
  revalidateSecret: string | undefined;
  /** Vercel Blob token for photo uploads. Without it, uploads are turned off. */
  blobToken: string | undefined;
}

export function readAdminEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
): AdminEnv {
  const databaseUrl = env.DATABASE_URL?.trim();
  if (!databaseUrl) throw new Error('The dashboard needs DATABASE_URL. See .env.example.');
  const storefrontUrl = (env.STOREFRONT_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
  if (!/^https?:\/\/[^/]+$/.test(storefrontUrl)) {
    throw new Error('STOREFRONT_URL must be an origin such as https://laportacake.com.');
  }
  return {
    databaseUrl,
    storefrontUrl,
    revalidateSecret: env.REVALIDATE_SECRET?.trim() || undefined,
    blobToken: env.BLOB_READ_WRITE_TOKEN?.trim() || undefined,
  };
}
