/**
 * True inside Cloudflare Workers: the live site (decision 0025) and
 * `pnpm preview:cloudflare`. False under Node.js: `next dev`, `next start`, the build and
 * the tests.
 *
 * No server-only import, so modules the tests load directly (env.ts) can ask.
 */
export function onCloudflare(): boolean {
  return globalThis.navigator?.userAgent === 'Cloudflare-Workers';
}
