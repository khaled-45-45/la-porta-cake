/**
 * True inside Cloudflare Workers: the live dashboard (decision 0024) and
 * `pnpm preview:cloudflare`. False under Node.js: `next dev`, `next start` and the tests.
 *
 * No server-only import, so modules the tests load directly (client-address.ts) can ask.
 */
export function onCloudflare(): boolean {
  return globalThis.navigator?.userAgent === 'Cloudflare-Workers';
}
