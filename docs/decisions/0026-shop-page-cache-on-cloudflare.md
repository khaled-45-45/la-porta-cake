# 0026. The shop's page cache on Cloudflare

- **Status:** Approved, 2026-12-19 (the owner chose to stay on the free plan instead of Workers Paid, $5 a month).
- **Builds on:** 0014 (security headers and the nonce policy), 0025 (the shop on Cloudflare Workers).

## Why

- On 2026-12-19, minutes after `laportacake.com` moved to the Worker, about 4 in 10 page requests failed with an empty 503: "Worker exceeded CPU time limit". The free plan gives each request about 10 ms of CPU; rendering a page takes far more (P99 around 500 ms). The trial on `new.laportacake.com` had shown no errors because almost nobody used it; Cloudflare tolerates occasional overruns, not a steady stream of them. Moving between pages fails most, because each move asks for several pages at once (Next.js page data and prefetches).
- Every page is rendered per request because of the nonce policy (0014), so Next.js cannot build pages ahead of time.

## Decision

- `worker.ts` answers page requests through `src/lib/edge-cache.ts`: the first render of a page is kept in Cloudflare's cache (Cache API, the data centre the Worker runs in), and later visitors get the copy, which costs almost no CPU.
- A copy is **fresh for one minute**. After that it is still served at once, and the page is rendered again in the background for the next visitors (stale-while-revalidate). A change saved in the dashboard shows within about a minute, on the second visit after it at the latest.
- A copy depends on the address (host, path, query), the `theme` cookie (day or night) and the headers Next.js uses for its page data (RSC). Only GET requests outside `/api/`, and only answers 200, 301, 302, 307, 308 or 404 without Set-Cookie, are kept. Visitors still get the page's own `Cache-Control` (no-store), so browsers do not keep pages.
- The answer header `x-lp-cache: fresh|stale` tells a copy from a render.

## Consequences

- **Nonce:** a cached page repeats the nonce it was rendered with, for every visitor until it is rendered again. The policy still matches the copy's scripts, but the nonce no longer protects against a script injected into that page. Accepted: the shop has no visitor-written content; everything on a page comes from the owner's dashboard. The route checks on Cloudflare accept a repeated nonce for the same page and still refuse one shared by two pages.
- A render that still runs out of CPU in the background is simply lost; visitors keep getting the older copy.
- Fallback if failures continue: Workers Paid ($5 a month, CPU up to minutes per request) with no code change.
