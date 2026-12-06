/**
 * A short plain-text 404 for file paths that do not exist (a missing photo, the site icon
 * browsers ask for). It needs no script, so it reads correctly under the no-script file
 * policy (next.config.ts), reads no file and echoes nothing from the request.
 *
 * `no-store`, like Next.js's own 404 pages: a file added later under the same name must
 * not stay "not found" in a CDN or browser cache.
 */
export function plainNotFound(): Response {
  return new Response('Not found\n', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
