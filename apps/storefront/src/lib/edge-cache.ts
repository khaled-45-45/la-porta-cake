/**
 * The shop's page cache on Cloudflare Workers (decision 0026).
 *
 * The free Workers plan gives each request about 10 ms of CPU. Rendering a page takes far
 * more, and once a page is opened several times in a row Cloudflare stops the Worker
 * mid-render (an empty 503). So the Worker keeps each answer it renders in Cloudflare's
 * cache (the Cache API, in the data centre the Worker runs in) and hands the copy to the
 * next visitors, which costs almost no CPU.
 *
 * A copy is fresh for {@link FRESH_MS}. After that it is still served, at once, and the page
 * is rendered again in the background for the visitors after (stale-while-revalidate), so a
 * change saved in the dashboard shows within about a minute.
 *
 * What a copy depends on, all in its key: the address (host, path and query, so the
 * indexed host and the test host never mix), the visitor's day or night choice (the
 * `theme` cookie, the only cookie a page reads), and the headers Next.js uses for its own
 * page data requests (RSC). Only answers without Set-Cookie are kept.
 *
 * The page's Content Security Policy travels with its copy, so a cached page keeps the
 * nonce it was rendered with: scripts in the copy still match the policy sent with it.
 */

/** How long a copy counts as fresh. */
export const FRESH_MS = 60_000;

/** How long Cloudflare may keep a copy at most (it may drop one sooner). */
export const KEEP_SECONDS = 7 * 24 * 60 * 60;

/** Request headers that change what Next.js answers for the same address. */
export const VARYING_HEADERS = [
  'rsc',
  'next-router-prefetch',
  'next-router-segment-prefetch',
  'next-router-state-tree',
  'next-url',
] as const;

const KEPT_STATUSES = new Set([200, 301, 302, 307, 308, 404]);

const STORED_AT = 'x-lp-stored-at';
const ORIGINAL_CACHE_CONTROL = 'x-lp-cache-control';
const ORIGINAL_VARY = 'x-lp-vary';

/** The part of Cloudflare's Cache API the shop uses. */
export interface PageCache {
  match(key: Request): Promise<Response | undefined>;
  put(key: Request, response: Response): Promise<void>;
}

export interface Background {
  waitUntil(promise: Promise<unknown>): void;
}

export type Render = (request: Request) => Promise<Response>;

/** Whether a request may be answered from the cache at all. */
export function cacheableRequest(request: Request): boolean {
  if (request.method !== 'GET') return false;
  const { pathname } = new URL(request.url);
  // The dashboard's refresh call and any other API route always run.
  return !pathname.startsWith('/api/');
}

/** Whether an answer may be kept for other visitors. */
export function cacheableResponse(response: Response): boolean {
  return KEPT_STATUSES.has(response.status) && !response.headers.has('set-cookie');
}

function themeOf(request: Request): string {
  const cookie = request.headers.get('cookie') ?? '';
  const match = /(?:^|;\s*)theme=([^;]*)/.exec(cookie);
  return match?.[1] ? decodeURIComponent(match[1]) : '';
}

async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * The cache key for a request: a GET for the same address plus a hash of everything else
 * the answer depends on.
 */
export async function cacheKey(request: Request): Promise<Request> {
  const url = new URL(request.url);
  const variant = [
    `theme=${themeOf(request)}`,
    ...VARYING_HEADERS.map((name) => `${name}=${request.headers.get(name) ?? ''}`),
  ].join('\n');
  url.searchParams.append('__lp_variant', await digest(variant));
  return new Request(url.toString(), { method: 'GET' });
}

/** The copy to store: always storable, with the page's own caching headers set aside. */
function storedCopy(response: Response, now: number): Response {
  const copy = new Response(response.body, response);
  const cacheControl = response.headers.get('cache-control');
  if (cacheControl !== null) copy.headers.set(ORIGINAL_CACHE_CONTROL, cacheControl);
  const vary = response.headers.get('vary');
  if (vary !== null) copy.headers.set(ORIGINAL_VARY, vary);
  copy.headers.delete('vary');
  copy.headers.set('cache-control', `public, max-age=${KEEP_SECONDS}`);
  copy.headers.set(STORED_AT, String(now));
  return copy;
}

/** A stored copy as the visitor gets it: the page's own headers back in place. */
function servedCopy(stored: Response, state: 'fresh' | 'stale'): Response {
  const response = new Response(stored.body, stored);
  const cacheControl = stored.headers.get(ORIGINAL_CACHE_CONTROL);
  if (cacheControl === null) response.headers.delete('cache-control');
  else response.headers.set('cache-control', cacheControl);
  const vary = stored.headers.get(ORIGINAL_VARY);
  if (vary !== null) response.headers.set('vary', vary);
  for (const name of [ORIGINAL_CACHE_CONTROL, ORIGINAL_VARY, STORED_AT, 'cf-cache-status', 'age']) {
    response.headers.delete(name);
  }
  response.headers.set('x-lp-cache', state);
  return response;
}

/** Renders the page and, when it may be kept, stores a copy. Returns the visitor's answer. */
async function renderAndStore(
  request: Request,
  key: Request,
  render: Render,
  cache: PageCache,
  background: Background,
  now: () => number,
): Promise<Response> {
  const response = await render(request);
  if (!cacheableResponse(response)) return response;
  const copy = storedCopy(response.clone(), now());
  background.waitUntil(cache.put(key, copy).catch(() => undefined));
  return response;
}

/**
 * Answers a request from the cache when it can, otherwise renders it (and keeps a copy).
 * A failure of the cache itself never fails the page: it is rendered as without a cache.
 */
export async function answerWithCache(
  request: Request,
  render: Render,
  cache: PageCache,
  background: Background,
  now: () => number = Date.now,
): Promise<Response> {
  if (!cacheableRequest(request)) return render(request);

  let key: Request;
  let stored: Response | undefined;
  try {
    key = await cacheKey(request);
    stored = await cache.match(key);
  } catch {
    return render(request);
  }

  if (stored === undefined) {
    return renderAndStore(request, key, render, cache, background, now);
  }

  const storedAt = Number(stored.headers.get(STORED_AT));
  const fresh = Number.isFinite(storedAt) && now() - storedAt < FRESH_MS;
  if (!fresh) {
    // Render again for the next visitors; this visitor gets the copy at once.
    const again = request.clone();
    background.waitUntil(
      renderAndStore(again, key, render, cache, background, now)
        .then((response) => response.body?.cancel())
        .catch(() => undefined),
    );
  }
  return servedCopy(stored, fresh ? 'fresh' : 'stale');
}
