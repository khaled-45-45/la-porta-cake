# 0025. The shop on Cloudflare Workers

- **Status:** Approved, 2026-12-18 (the owner chose it on 2026-12-18, when the Netlify free plan had 10 of its 300 monthly credits left).
- **Builds on:** 0014 (security headers and the nonce policy), 0017 (dashboard and PostgreSQL), 0020 (free hosting on Netlify), 0023 (photos on Cloudflare R2), 0024 (the dashboard on Cloudflare Workers). **Replaces** 0020 for the storefront once `laportacake.com` points at the Worker.

## Why

- On 2026-12-18 the Netlify team had used 289.6 of its 300 monthly credits in three days: 255 of them for 17 production deploys (15 each), about 35 for visitors. At 0 every Netlify site pauses ("Site not available") until the next month (16 January 2027) and deploys stop too. The free plan cannot buy more.
- Workers on the free plan charge nothing per deploy or per gigabyte: 100,000 requests a day, built files and photos free and unlimited, Workers Builds 3,000 build minutes a month (checked 2026-12-18). The dashboard has run there since 2026-12-18 (0024).

## Decision

- The storefront (`apps/storefront`) runs as the Worker **`laportacake`**, built with the **OpenNext adapter** like the dashboard, deployed by **Workers Builds** from `apps/storefront`. Settings: `wrangler.jsonc`, `open-next.config.ts`, and `worker.ts` (the entry).
- **Database:** the same Hyperdrive configuration as the dashboard (`HYPERDRIVE`, cache off), one connection per request, closed after the response. To keep the queries low (Hyperdrive's free plan: 100,000 a day for the account, and one catalogue read is nine queries), each Worker instance shares the last catalogue it read for **one minute** (`src/lib/data/shared-snapshot.ts`). Only finished reads are shared. `/api/revalidate` drops it in the instance that receives the call; other instances show a dashboard change within a minute. Under Node.js nothing changes: one shared pool, one read per page.
- **Photos:** `/_next/image` resizes through **Cloudflare Images** (`IMAGES` binding). The free plan includes 5,000 different resizings a month; past that, new sizes fail until the next month and nothing is charged. The site uses far fewer (a few dozen photos at a few widths). `PHOTOS_PUBLIC_HOST` must be a **build** variable, as on Netlify.
- **Headers (0014):** pages and the proxy's answers as before. On Workers, built files and public photos are served without running the Worker, so `scripts/cloudflare-assets-headers.mjs` copies the header rules of `next.config.ts` (from `.next/routes-manifest.json`) into `.open-next/assets/_headers`, with a one-year `immutable` cache for `/_next/static`. Answers that skip Next.js's header rules there (the proxy's `/` → `/ar` redirect, the image optimizer) get the security headers from `worker.ts`. The route checks run against the Worker in Cloudflare's own runtime too (`ROUTES_SERVER=cloudflare pnpm test:routes`, in CI).
- **Indexing (0021)** is unchanged: only the host `laportacake.com` is indexed. The Worker has no workers.dev or preview address; a test hostname answers `noindex`.
- **Placement** next to Neon (`aws:us-east-2`), as for the dashboard.
- Next.js goes to **16.5.2** in the storefront too (OpenNext's minimum), the same as the dashboard.

## Risk: CPU time on the free plan

The free plan allows 10 ms of CPU per request; Cloudflare tolerates occasional overruns and answers **error 1102** to a Worker that overruns all the time. Shop pages render per request (the nonce) and likely take more than 10 ms. The dashboard ran with a CPU P99 of 365 ms and no errors on its first day, but the shop has more visitors. So: a test hostname first, then the switch, then **watch Worker > Metrics** (CPU time, errors). If 1102 errors appear: Workers Paid ($5 a month, 30 s of CPU per request), still cheaper than Netlify Personal ($9 a month, 1,000 credits).

## Consequences

- The Netlify storefront site's builds are **stopped** (2026-12-18) so no merge spends credits; its last deploy keeps serving until the domain moves, and stays as a fallback until the next month.
- Error tracking on the server stays off on Cloudflare, as for the dashboard (`@sentry/cloudflare` is a follow-up). The browser part is unchanged.
- `www.laportacake.com` → `laportacake.com` and `http://` → `https://` are Cloudflare rules now, no longer Netlify's (docs/deployment.md).
