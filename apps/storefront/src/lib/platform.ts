/**
 * True inside Cloudflare Workers: the live site on Workers (decision 0025) and
 * `pnpm preview:cloudflare`. False under Node.js: `next dev`, `next start` and the tests.
 *
 * No server-only import, so the tests can load it directly.
 */
export function onCloudflare(): boolean {
  return globalThis.navigator?.userAgent === 'Cloudflare-Workers';
}
