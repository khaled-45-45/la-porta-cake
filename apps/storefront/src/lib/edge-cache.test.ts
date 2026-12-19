// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { answerWithCache, cacheKey, FRESH_MS, type PageCache } from './edge-cache';

function memoryCache(): PageCache & { size(): number } {
  const entries = new Map<string, Response>();
  return {
    async match(key) {
      const stored = entries.get(key.url);
      return stored?.clone();
    },
    async put(key, response) {
      entries.set(key.url, new Response(await response.arrayBuffer(), response));
    },
    size: () => entries.size,
  };
}

function backgroundTasks() {
  const tasks: Promise<unknown>[] = [];
  return {
    waitUntil: (task: Promise<unknown>) => void tasks.push(task),
    settle: async () => {
      while (tasks.length > 0) await tasks.shift();
    },
  };
}

function page(body: string, init: ResponseInit = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'text/html',
      'cache-control': 'private, no-cache, no-store, max-age=0, must-revalidate',
      'content-security-policy': "script-src 'nonce-abc'",
      vary: 'rsc, next-router-state-tree',
    },
    ...init,
  });
}

const home = 'https://laportacake.com/ar';

describe('page cache on Cloudflare (decision 0026)', () => {
  it('renders once, then answers from the copy with the page’s own headers', async () => {
    const cache = memoryCache();
    const background = backgroundTasks();
    const render = vi.fn(async () => page('<html>home</html>'));

    const first = await answerWithCache(new Request(home), render, cache, background, () => 0);
    expect(await first.text()).toBe('<html>home</html>');
    await background.settle();

    const second = await answerWithCache(new Request(home), render, cache, background, () => 10);
    expect(render).toHaveBeenCalledTimes(1);
    expect(await second.text()).toBe('<html>home</html>');
    expect(second.headers.get('x-lp-cache')).toBe('fresh');
    expect(second.headers.get('cache-control')).toBe(
      'private, no-cache, no-store, max-age=0, must-revalidate',
    );
    expect(second.headers.get('content-security-policy')).toBe("script-src 'nonce-abc'");
    expect(second.headers.get('vary')).toBe('rsc, next-router-state-tree');
    expect(second.headers.get('x-lp-stored-at')).toBeNull();
  });

  it('serves a stale copy at once and renders again in the background', async () => {
    const cache = memoryCache();
    const background = backgroundTasks();
    let version = 1;
    const render = vi.fn(async () => page(`v${version}`));
    let time = 0;
    const now = () => time;

    await answerWithCache(new Request(home), render, cache, background, now);
    await background.settle();

    version = 2;
    time = FRESH_MS;
    const stale = await answerWithCache(new Request(home), render, cache, background, now);
    expect(await stale.text()).toBe('v1');
    expect(stale.headers.get('x-lp-cache')).toBe('stale');
    await background.settle();
    expect(render).toHaveBeenCalledTimes(2);

    const after = await answerWithCache(new Request(home), render, cache, background, now);
    expect(await after.text()).toBe('v2');
    expect(after.headers.get('x-lp-cache')).toBe('fresh');
  });

  it('keeps day and night apart, and page data (RSC) apart from the page', async () => {
    const plain = await cacheKey(new Request(home));
    const day = await cacheKey(new Request(home, { headers: { cookie: 'a=1; theme=light' } }));
    const data = await cacheKey(new Request(home, { headers: { rsc: '1' } }));
    const otherCookie = await cacheKey(new Request(home, { headers: { cookie: 'a=2' } }));
    expect(new Set([plain.url, day.url, data.url]).size).toBe(3);
    expect(otherCookie.url).toBe(plain.url);
    expect(new URL(plain.url).pathname).toBe('/ar');
  });

  it('never keeps an answer that sets a cookie, an error, or an API call', async () => {
    const cache = memoryCache();
    const background = backgroundTasks();

    await answerWithCache(
      new Request(home),
      async () => page('x', { headers: { 'set-cookie': 'a=1' } }),
      cache,
      background,
    );
    await answerWithCache(
      new Request('https://laportacake.com/en'),
      async () => new Response('', { status: 503 }),
      cache,
      background,
    );
    const api = vi.fn(async () => new Response('ok'));
    await answerWithCache(
      new Request('https://laportacake.com/api/revalidate'),
      api,
      cache,
      background,
    );
    await answerWithCache(
      new Request('https://laportacake.com/api/revalidate'),
      api,
      cache,
      background,
    );
    await answerWithCache(
      new Request(home, { method: 'POST', body: 'x' }),
      async () => page('posted'),
      cache,
      background,
    );
    await background.settle();
    expect(cache.size()).toBe(0);
    expect(api).toHaveBeenCalledTimes(2);
  });

  it('renders as without a cache when the cache itself fails', async () => {
    const broken: PageCache = {
      match: () => Promise.reject(new Error('cache down')),
      put: () => Promise.reject(new Error('cache down')),
    };
    const response = await answerWithCache(
      new Request(home),
      async () => page('still here'),
      broken,
      backgroundTasks(),
    );
    expect(await response.text()).toBe('still here');
  });
});
