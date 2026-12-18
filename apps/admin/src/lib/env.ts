import 'server-only';

import { parsePhotoHost } from '@la-porta/domain';

import { type PhotoStore, readPhotoStore } from './photo-settings';
import { onCloudflare } from './platform';

export interface AdminEnv {
  /**
   * The PostgreSQL address (DATABASE_URL). Not needed on Cloudflare, where the HYPERDRIVE
   * binding holds it (decision 0024).
   */
  databaseUrl: string | undefined;
  /** Where the public site runs; used to show its photos and to refresh its pages. */
  storefrontUrl: string;
  /** Shared with the storefront's /api/revalidate. Without it the site refreshes on rebuild only. */
  revalidateSecret: string | undefined;
  /**
   * The R2 bucket that uploads are written to with an access key (R2_* settings, decision
   * 0023). On Cloudflare the PHOTOS binding is used instead (lib/photo-uploads.ts).
   */
  photoStore: PhotoStore | undefined;
  /** The photo store's public host (PHOTOS_PUBLIC_HOST). Only photos from it can be saved. */
  photoHost: string | undefined;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function readAdminEnv(
  env: Readonly<Record<string, string | undefined>> = process.env,
  cloudflare = onCloudflare(),
): AdminEnv {
  const databaseUrl = env.DATABASE_URL?.trim() || undefined;
  if (!databaseUrl && !cloudflare) {
    throw new Error('The dashboard needs DATABASE_URL. See .env.example.');
  }

  const production = env.NODE_ENV === 'production';
  const configured = env.STOREFRONT_URL?.trim();
  if (production && !configured) {
    throw new Error('STOREFRONT_URL is required in production, e.g. https://laportacake.com.');
  }
  const storefrontUrl = (configured || 'http://localhost:3000').replace(/\/+$/, '');
  if (!/^https?:\/\/[^/]+$/.test(storefrontUrl)) {
    throw new Error('STOREFRONT_URL must be an origin such as https://laportacake.com.');
  }
  // The refresh call carries REVALIDATE_SECRET: in production it must not travel unencrypted.
  // Plain http stays allowed for this computer, for `next start` on a local build.
  if (
    production &&
    storefrontUrl.startsWith('http:') &&
    !LOCAL_HOSTS.has(new URL(storefrontUrl).hostname)
  ) {
    throw new Error('STOREFRONT_URL must start with https:// in production.');
  }

  return {
    databaseUrl,
    storefrontUrl,
    revalidateSecret: env.REVALIDATE_SECRET?.trim() || undefined,
    photoStore: readPhotoStore(env),
    photoHost: parsePhotoHost(env.PHOTOS_PUBLIC_HOST),
  };
}
