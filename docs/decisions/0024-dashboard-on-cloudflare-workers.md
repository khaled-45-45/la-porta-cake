# 0024. The dashboard on Cloudflare Workers

- **Status:** Accepted, 2026-12-18 (the owner asked on 2026-12-17 to move the dashboard to Cloudflare, and on 2026-12-18 to finish the move; the Netlify dashboard site stays as a fallback until the Worker has run well for a while).
- **Builds on:** 0017 (dashboard and PostgreSQL), 0020 (free hosting on Netlify), 0023 (photos on Cloudflare R2). The storefront stays on Netlify.

## Decision

- The dashboard (`apps/admin`) runs as a **Cloudflare Worker** on the free plan, built with the **OpenNext adapter** (`@opennextjs/cloudflare`), which runs the normal Next.js server inside Workers. Settings: `apps/admin/wrangler.jsonc` and `open-next.config.ts`.
- **Workers Builds** builds and deploys it from GitHub (root directory `apps/admin`). No Cloudflare key is kept in GitHub or on a computer.
- **Database:** through **Hyperdrive** (binding `HYPERDRIVE`), which keeps the connections to Neon open between requests. Its query cache stays **off**: the dashboard reads what it has just written and checks the session on every request. A Worker cannot reuse a connection opened by another request, so each request opens its own (`lib/db.ts`) and closes them after the response. Under Node.js (`next dev`, `next start`, Netlify) nothing changes: one shared pool from `DATABASE_URL`.
- **Placement:** the Worker runs next to the database (`placement.region = aws:us-east-2`, Ohio), as the Netlify functions did, so the several queries of a page stay short trips.
- **Photos:** uploads write through the Worker's **R2 binding** (`PHOTOS` → bucket `laporta-photos`), with the photo's SHA-256 checked by R2. No access key is needed there; the `R2_*` key stays only for Node.js hosts.
- **Sign-in limit per address:** on Cloudflare only `cf-connecting-ip` counts (Cloudflare sets it and replaces any value the visitor sent). Netlify's and the generic headers are not trusted there, and `cf-connecting-ip` is not trusted elsewhere.
- **Protection in front:** **Cloudflare Access** (Zero Trust free plan, up to 50 users) replaces Netlify's private-site login: an e-mailed one-time code for the allowed addresses before the dashboard's own password and two-step code. The Worker has **no workers.dev address and no preview addresses** (`workers_dev` and `preview_urls` are false), so the only way in is through the custom domain that Access covers.
- Next.js goes to **16.5.2** in the dashboard only (OpenNext's minimum). The storefront keeps 16.4.6 until its own update.

## Why

- Netlify's free plan has 300 credits a month and pauses every site when they run out; each dashboard deploy costs 15. Workers Builds and Workers are free at this size (3,000 build minutes a month; 100,000 requests a day; Hyperdrive 100,000 queries a day; checked 2026-12-17).
- The domain, the photo bucket and now Access are already on the owner's Cloudflare account.

## Risk: CPU time on the free plan

- A Worker on the free plan gets **10 ms of CPU time per request**. Cloudflare tolerates a Worker that goes over it now and then, but answers **error 1102** to one that goes over it all the time (Workers limits page, checked 2026-12-17).
- Next.js pages commonly use more than 10 ms (reports of about 9 ms for a sign-in page and 30–50 ms for larger pages), and checking a password with scrypt is slow on purpose (tens of milliseconds). With one to three people using the dashboard, overruns are occasional, but not proven to stay within the tolerance.
- Hence the trial: the Worker first runs on a test address next to the live Netlify dashboard. The Workers metrics (CPU time per request, errors) decide. If 1102 errors appear, the options are to stay on Netlify for the dashboard, or Workers Paid ($5 a month, 30 s of CPU per request). The password hash strength is **not** lowered to fit.

## Consequences

- `proxy.ts` (the cheap cookie gate) runs as Node.js middleware, which OpenNext supports only as experimental. Every page and action still checks the session on the server (`lib/session.ts`), so the gate is extra, not the protection.
- Error tracking (0018) stays off on Cloudflare until set up again: `@sentry/nextjs`'s server part is for Node.js; Workers need `@sentry/cloudflare`. A follow-up, when a DSN exists.
- Two hosts must not run the dashboard against the production database for long: once the switch is done, the Netlify dashboard site is removed.
