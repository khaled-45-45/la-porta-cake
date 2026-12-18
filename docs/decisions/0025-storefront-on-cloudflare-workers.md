# 0025. The storefront on Cloudflare Workers

- **Status:** Proposed, 2026-12-19 (the owner asked on 2026-12-19 to move the shop's site, not only the dashboard, to Cloudflare). Trial first; the Netlify site stays live until the switch.
- **Builds on:** 0014 (per-request rendering), 0017 (PostgreSQL), 0020 (Netlify), 0021 (search engines), 0024 (the dashboard on Workers), which it follows step for step.

## Decision

- The storefront (`apps/storefront`) runs as the **Cloudflare Worker `laportacake`** on the free plan, built with the **OpenNext adapter** like the dashboard. Settings: `apps/storefront/wrangler.jsonc` and `open-next.config.ts`. **Workers Builds** builds and deploys it from GitHub (root directory `apps/storefront`).
- **Database:** the same Hyperdrive configuration as the dashboard (`laporta-neon`, cache off, binding `HYPERDRIVE`), with connections per request, closed after the response (`lib/data/index.ts`). `DATA_SOURCE=db` is a plain variable in `wrangler.jsonc`; `DATABASE_URL` is not set on the Worker. Under Node.js nothing changes.
- **Build without the database:** the build lists the pages' slugs from the JSON files (no `DATA_SOURCE` at build time), so no database address is kept in the build settings. Every page renders per request from the database anyway (0014, 0017), so the list only names pages, it never fixes their content.
- **Nothing cached between requests:** no incremental cache, tag cache or queue, as every page is per request (the CSP nonce). The dashboard's refresh call (`/api/revalidate`) still answers 200 and has nothing to clear.
- **Photos:** `next/image` resizes through the Worker's **Images binding** (`IMAGES`, Cloudflare Images). The free plan has 5,000 different resizes (photo × width × format) a month; past that, new sizes fail until the next month and nothing is charged. The site's photos (about 50) at every width the optimizer offers stay well below it (under 1,000). `PHOTOS_PUBLIC_HOST` stays a **build** variable (the optimizer's allowed hosts are written into the build).
- **Placement:** next to Neon (`aws:us-east-2`, Ohio), as on Netlify: the page's queries stay short trips; built files and photos come from the Cloudflare location nearest the visitor.
- **Trial address:** the Worker's `laportacake.<account>.workers.dev` address. It answers `noindex` and a disallowing `robots.txt` (0021), so search engines do not see a copy. No preview addresses.
- Next.js goes to **16.5.2** in the storefront too (OpenNext's minimum), the same as the dashboard.

## Why

- Netlify's free plan has 300 credits a month and pauses **every** site when they run out (0020); the storefront's traffic counts against them (10,000 requests cost 2 credits, 1 GB costs 20). The Workers free plan has 100,000 requests a day, no traffic fees and 3,000 build minutes a month (checked 2026-12-17, 0024).
- The domain, the photo bucket, Hyperdrive and the dashboard are already on the owner's Cloudflare account: one place for everything.

## Risk: CPU time on the free plan

- The same limit as 0024: **10 ms of CPU time per request**, tolerated now and then, **error 1102** if exceeded all the time. Here it matters more than for the dashboard: the visitors are customers, and every page renders per request (React, next-intl, the catalogue).
- Hence the trial on the workers.dev address while laportacake.com stays on Netlify. The Workers metrics (CPU time per request, errors) on real page views decide. If 1102 errors appear, the options are to keep the storefront on Netlify, or Workers Paid ($5 a month, 30 s of CPU per request), which also covers the dashboard.

## Switching laportacake.com (after a good trial)

Netlify did three things that Cloudflare must then do (docs/deployment.md): `www` → the bare domain (a redirect rule), `http://` → `https://` (Always Use HTTPS), and HSTS (SSL/TLS > Edge Certificates, the same one year Netlify sent, without `includeSubDomains` or `preload`). The two DNS records for `@` and `www` that point at Netlify are removed before the Worker's custom domains are added.

## Consequences

- `proxy.ts` (CSP nonce and locale routing) runs as Node.js middleware, which OpenNext supports only as experimental, as in the dashboard (0024). The route checks (`pnpm test:routes`) run against `next start`, not the Worker: the headers on the trial address are checked by hand before the switch.
- Error tracking (0018) stays off on Cloudflare until set up again with `@sentry/cloudflare` (as in 0024).
- OpenNext's build creates symbolic links, which Windows refuses without Developer Mode: build the Worker in Workers Builds, CI or WSL, not in a plain Windows shell.
- Once laportacake.com runs on the Worker and the dashboard no longer runs on Netlify, the Netlify sites are removed.
