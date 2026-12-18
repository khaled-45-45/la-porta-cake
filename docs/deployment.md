# Deployment readiness

Status (2026-12-17): both apps are live on Netlify (decision 0020): the storefront at https://laportacake.com and the dashboard at https://admin.laportacake.com. The dashboard is being moved to Cloudflare Workers (decision 0024), and the storefront after it (decision 0025, 2026-12-19). The domain is registered at Cloudflare (DNS only). The sections below were written in Phase 7 (2026-11-26) for any Node.js host and still apply.

## 1. What the site needs to run

| Item | Requirement |
|---|---|
| Runtime | A Node.js server. Every page renders per request (the CSP nonce, decision 0014), so a static export or a CDN-only host does not work |
| Node.js | 26.x (`engines`: `>=26.0.0 <27.0.0`; installs refuse other versions) |
| pnpm | 12.23.0 (`packageManager`; `engineStrict: true`) |
| Memory and CPU | Small: one process serves the whole site. Local median response 18–28 ms per page |
| Database, storage, accounts, payment | None in V1 |
| Outbound network | None for the site itself: WhatsApp, Instagram, Facebook and Maps are links the visitor opens. With error tracking on (section 6, decision 0018), the server and visitors' browsers send error reports to Sentry |

## 2. Build and start

```sh
pnpm install --frozen-lockfile     # exact versions from pnpm-lock.yaml; dependency install scripts stay blocked
pnpm check                         # format, lint, types, unit tests, build, production route checks
pnpm build                         # production build of all packages
pnpm --filter @la-porta/storefront start -p 3000      # next start, NODE_ENV=production
```

- Run `pnpm check` and `pnpm verify:review-assets` before every release; both must pass.
- GitHub Actions (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`, without secrets, in three jobs: `pnpm check` as above; the database path (every migration on an empty PGlite database, the seed, the migrations again, then the site built from the database and the route checks against it); and both apps built with error tracking on, with the route checks again. Merge only with all three green.
- The build is reproducible from Git alone: a fresh copy of the tracked files installs offline from the lockfile and passes `pnpm check` (checked in Phases 3–7).
- **Do not upload `private-assets/`.** It is outside `public/` and outside Git (decision 0010). Deploying from Git cannot include it; deploying from a local folder must exclude it.

### On Netlify (decision 0020)

Two Netlify sites from the same GitHub repository, one per app, on the free plan:

| Site | Package directory | Variables (section 3) |
|---|---|---|
| Storefront | `apps/storefront` | `DATA_SOURCE=db`, `DATABASE_URL`, `REVALIDATE_SECRET`, `PHOTOS_PUBLIC_HOST` |
| Dashboard | `apps/admin` | `DATABASE_URL`, `REVALIDATE_SECRET` (same value), `STOREFRONT_URL=https://laportacake.com`, `R2_*` and `PHOTOS_PUBLIC_HOST` for photo uploads |

- Leave the **base directory** empty (the repository root: pnpm installs the whole workspace there) and set the **package directory** per site. Each app's `netlify.toml` holds its build command, publish folder and Node.js 26; Netlify installs pnpm 12.23.0 through Corepack from `packageManager` in the root `package.json`.
- **Credits.** The free plan has 300 credits a month and pauses every site until the next month when they run out (checked 2026-12-16: a production deploy costs 15, 1 GB of traffic 20, 10,000 requests 2, deploy previews nothing). So each app builds only when its own folder, `packages/` or the dependencies changed (`scripts/netlify-ignore.sh`): merge in batches, not one small pull request at a time. Watch the usage page after launch.
- **Dashboard site:** turn deploy previews off (Site configuration > Build & deploy > Deploy Previews: none), because a preview would reach the production database.
- **Region.** Functions on the free plan run in US East (Ohio, `cmh`), and only paid plans can move them. Create the Neon database in AWS US East 2 (Ohio) so the queries of each page stay local; visitors in Jordan wait for one trip to Ohio per page, while built files and images come from Netlify's CDN.
- **Photo uploads** from the dashboard go to the Cloudflare R2 bucket `laporta-photos` (decision 0023; free up to 10 GB, 1 million writes and 10 million reads a month, no traffic fees), served at `https://images.laportacake.com` (the bucket's custom domain, connected in R2 > bucket > Settings > Custom Domains; Cloudflare adds the DNS record itself). The dashboard writes with an access key limited to that bucket ("Object Read & Write"). The storefront shows uploaded photos through Netlify's Image CDN, which only fetches from `PHOTOS_PUBLIC_HOST` (the Next.js runtime turns `images.remotePatterns` into the CDN's allowed remote images), so that variable must be set on the storefront **before** its build. The photos in `public/images` are served as before.
- **Database scripts:** run `pnpm db:migrate`, then `pnpm db:seed`, then `pnpm db:create-owner` from a computer with the repository, with the Neon address set only for that shell (PowerShell: `$env:DATABASE_URL = "…"`). An address already in the environment wins over `.env.local`, so the local development settings stay untouched. Run `pnpm db:migrate` again before deploying any change that adds a migration.
- **Starting from the local database instead:** with the local database running (`pnpm db:dev`), `$env:TARGET_DATABASE_URL = "…"; pnpm db:copy` migrates the new database and copies the content, dashboard accounts (passwords, two-step keys, recovery codes) and audit log into it in one transaction. It refuses a target that already holds data or a source with missing migrations. Sign-in sessions are not copied.
- **Forgotten dashboard password:** with the database address set for that shell, `pnpm db:reset-password -- --email you@example.com` asks for a new password twice (typed, never an argument) and signs the account out everywhere. Two-step sign-in stays on; a lost phone is `pnpm db:reset-two-step`.
- The dashboard's per-address sign-in limit reads Netlify's `x-nf-client-connection-ip` first, and only `cf-connecting-ip` on Cloudflare (`apps/admin/src/lib/client-address.ts`).
- **After changing a variable**, deploy that site again so its functions read the new value. A plain "Trigger deploy" of an unchanged commit is skipped by `scripts/netlify-ignore.sh`; use the live deploy's menu > **Retry without cache with latest branch commit**, which always builds (15 credits).
- **Domain** (2026-12-17): at Cloudflare, `CNAME @` and `CNAME www` → `laportacake.netlify.app`, `CNAME admin` → `laportacake-admin.netlify.app`, all DNS only (grey cloud), so Netlify issues and renews the certificates. `laportacake.com` is the storefront's primary domain; Netlify redirects `www` and `http://` to it.

### The dashboard on Cloudflare Workers (decision 0024)

Being moved from Netlify (2026-12-17): first a trial on a test address, then `admin.laportacake.com`. The storefront follows (next section).

- **Build:** Workers Builds, connected to the GitHub repository. Root directory `apps/admin`. Build variables `NODE_VERSION=26` and `SKIP_DEPENDENCY_INSTALL=true`. Build command `cd ../.. && pnpm install --frozen-lockfile && pnpm --filter @la-porta/admin build:cloudflare`. Deploy command `pnpm deploy:cloudflare`. Build watch paths: `apps/admin/*`, `packages/*`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`. Builds for non-production branches **off** (they would reach the production database).
- **Production branch:** the pull request's branch during the trial (the Worker is named `laportacake-admin`, like `wrangler.jsonc`); set it back to `main` when the pull request merges.
- **Database:** a Hyperdrive configuration (Storage & databases > Hyperdrive) with Neon's **direct** connection string (not the `-pooler` one; Hyperdrive pools itself) and **caching off**. Its id goes in `wrangler.jsonc` (`hyperdrive[0].id`); the id is not secret, the connection string is, and stays in Hyperdrive. `DATABASE_URL` is not set on the Worker.
- **Photos:** the `PHOTOS` binding to the bucket `laporta-photos` in `wrangler.jsonc`. No `R2_*` settings on the Worker. Once Netlify's dashboard is gone, delete the R2 API token "laporta-dashboard-uploads".
- **Variables:** `STOREFRONT_URL` and `PHOTOS_PUBLIC_HOST` are in `wrangler.jsonc`. `REVALIDATE_SECRET` is a **secret** (Worker > Settings > Variables and Secrets), the same value as the storefront's live value on Netlify (a new one was made for the move on 2026-12-18; the storefront reads it from its next deploy).
- **Access:** Zero Trust > Access > Applications > self-hosted ("La Porta dashboard"), policy Allow for the owner's and staff e-mail addresses, login method One-time PIN (Integrations > Identity providers). Add a hostname to it **before** connecting that hostname to the Worker, and only once the hostname points at Cloudflare: after a login Access visits every hostname of the application to set its cookie, so a hostname still pointing at Netlify ends the login on a 404. The Worker has no workers.dev or preview address, so nothing reaches it around Access.
- **Domain:** Worker > Settings > Domains & Routes > Custom domain. For `admin.laportacake.com`, first delete the `CNAME admin` record that points to Netlify.
- **Watch after the switch:** Worker > Metrics: CPU time per request and errors. Error 1102 means the free plan's 10 ms CPU limit was hit too often (decision 0024).
- **Locally, in the Workers runtime:** with the local database running, `pnpm --filter @la-porta/admin preview:cloudflare` builds and serves it on http://localhost:3301. It reaches the local database through `localConnectionString` in `wrangler.jsonc` (the deploy step needs that field too, though the Worker never uses it). `pnpm dev:admin` stays the normal way to work on it.

### The storefront on Cloudflare Workers (decision 0025)

Being moved from Netlify (2026-12-19): first a trial on the Worker's workers.dev address, then `laportacake.com`. Same pattern as the dashboard above.

- **Build:** Workers Builds, a second Worker connected to the same GitHub repository. Root directory `apps/storefront`. Build variables `NODE_VERSION=26`, `SKIP_DEPENDENCY_INSTALL=true` and `PHOTOS_PUBLIC_HOST=images.laportacake.com` (read at build time). No `DATA_SOURCE` or `DATABASE_URL` in the build: it lists page slugs from the JSON files. Build command `cd ../.. && pnpm install --frozen-lockfile && pnpm --filter @la-porta/storefront build:cloudflare`. Deploy command `pnpm deploy:cloudflare`. Build watch paths: `apps/storefront/*`, `packages/*`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`. Builds for non-production branches **off**.
- **Production branch:** the pull request's branch during the trial (the Worker is named `laportacake`, like `wrangler.jsonc`); `main` once it merges.
- **Database:** the dashboard's Hyperdrive configuration `laporta-neon` (its id is already in `wrangler.jsonc`). `DATA_SOURCE=db` is in `wrangler.jsonc`.
- **Photos:** the `IMAGES` binding (Cloudflare Images) resizes them; nothing to set up beyond the binding. If resized photos fail with error 9432, the account is on Images' old billing and must be moved to the Images subscription (Images > Plans); error 9422 means the month's 5,000 free resizes are used up.
- **Secret:** `REVALIDATE_SECRET` (Worker > Settings > Variables and Secrets), the same value as the dashboard's.
- **Trial:** open `https://laportacake.<account>.workers.dev/ar`, browse every page type and send the custom-order form to WhatsApp once; check the headers of a page, a 404, a photo and a built file against section 5; save a change in the dashboard and see it on the next visit. Then watch Worker > Metrics for CPU time and errors for a few days (error 1102: decision 0025).
- **Switch to laportacake.com:** in DNS delete `CNAME @` and `CNAME www` (→ Netlify); Worker > Settings > Domains & Routes: add custom domains `laportacake.com` and `www.laportacake.com`; Rules > Redirect Rules: `www.laportacake.com/*` → `https://laportacake.com/${1}` (301, keep the query string); SSL/TLS > Edge Certificates: Always Use HTTPS on, and HSTS with `max-age` one year, without `includeSubDomains` and `preload` (as Netlify sent). The dashboard's `STOREFRONT_URL` stays `https://laportacake.com`. Then set `workers_dev` to false in `wrangler.jsonc`, and remove the Netlify site once the Worker has run well.
- **Locally, in the Workers runtime:** with the local database running, `pnpm --filter @la-porta/storefront preview:cloudflare` builds and serves it on http://localhost:3001 (not in a plain Windows shell, see decision 0025).

## 3. Environment variables

No variable is required for the storefront alone (the dashboard needs the database ones). `.env.example` lists them; `src/instrumentation.ts` checks the settings when the server starts and stops it on a wrong value.

| Variable | When | Value |
|---|---|---|
| `DATA_SOURCE` | Optional | `local` (default, the JSON files) or `db` (PostgreSQL, decision 0017) |
| `DATABASE_URL` | With `DATA_SOURCE=db` and for the dashboard | The PostgreSQL address, kept in the host's secret settings |
| `REVALIDATE_SECRET` | With the dashboard | At least 32 characters, the same in both apps. Without it `/api/revalidate` answers 404 |
| `STOREFRONT_URL` | Dashboard, required in production | The storefront's https origin, e.g. `https://laportacake.com`. The dashboard refuses to start in production without it or with `http://` (except localhost), because the refresh call carries `REVALIDATE_SECRET` |
| `R2_ACCOUNT_ID`, `R2_BUCKET` | Dashboard only, for photo uploads | The Cloudflare account id (32 characters, also in the bucket's S3 API address) and the bucket name, e.g. `laporta-photos`. Not secret |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Dashboard only, for photo uploads | The R2 API token's access key pair ("Object Read & Write" on that bucket only), kept in the host's secret settings. All four `R2_*` or none: a half-set or malformed value stops the dashboard's build |
| `PHOTOS_PUBLIC_HOST` | Both apps, with photo uploads; storefront **at build time** | The bucket's public custom domain, e.g. `images.laportacake.com` (not secret). The storefront's image optimizer accepts photos from this host only, and the dashboard saves photos from it only. Without it no uploaded photo is shown and uploads stay off |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | Only with more than one server instance | A random key, the same on every instance, kept in the host's secret settings. Without it, instances reject each other's form posts after a redeploy |
| `NEXT_PUBLIC_SENTRY_DSN` | Optional, both apps, **at build time** | The DSN of that app's Sentry project (section 6). Empty: error tracking off. It is written into the build, so a change needs a new deployment, and a malformed value stops the build. Not a secret |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | Optional, build time only | All three: the build uploads its source maps to Sentry for readable stack traces. The token is a build secret (an organization token with source map upload rights), kept in the host's build settings. Source maps are removed from the public build with or without it |

`NEXT_PUBLIC_SENTRY_DSN` is the only `NEXT_PUBLIC_` variable. Anything with that prefix is copied into the browser bundle, so it must never hold a secret; a Sentry DSN only lets a browser send reports to one project.

## 4. HTTPS, domain and DNS

- HTTPS is required before launch. The host must redirect `http://` to `https://` and renew the certificate.
- Decide one canonical host name (with or without `www`) and redirect the other to it.
- DNS records follow the chosen host's instructions (A/AAAA or CNAME).
- Once HTTPS works on the final domain, enable **HSTS at the host**: `Strict-Transport-Security: max-age=63072000; includeSubDomains`. Start with a short `max-age` (for example one day) and raise it after a week without problems. Add `preload` only as a separate, deliberate decision; it is hard to undo.
- The app does not send HSTS itself (a route check confirms this), so it cannot lock a non-HTTPS environment.
- **On Netlify (checked 2026-12-17):** the canonical host is `laportacake.com` (no `www`). `http://` answers 301 to `https://`, `www` answers 301 to the bare domain, and the certificates are valid on `laportacake.com`, `www` and `admin`. Netlify sends `Strict-Transport-Security: max-age=31536000` on its own for HTTPS responses, without `includeSubDomains` or `preload`; nothing needs to be added. Keep `preload` out unless decided separately.
- **Search engines (decision 0021):** pages are indexed only on https://laportacake.com, with canonical links there; any other address (the Netlify address, deploy previews, a local server) answers `noindex` and a `/robots.txt` that disallows everything. `/sitemap.xml` lists every public page in both languages. After launch, add the domain to Google Search Console and submit `https://laportacake.com/sitemap.xml`.

## 5. Security headers: who sends what

Every page, redirect and file response carries exactly one Content Security Policy. `pnpm test:routes` checks each type below on a real production server.

Two kinds of short plain-text error carry no policy, because Next.js answers them itself:

- The image optimizer's error answers, for example a 400 for a width or URL it does not allow, or a 404 for a missing photo. They keep the other security headers in the table.
- A path with broken percent-encoding. It gets no headers at all (see the rules below).

Neither contains markup or details from the server.

| Header | Sent by | Responses |
|---|---|---|
| `Content-Security-Policy` with a per-request nonce | `src/proxy.ts` | Every path outside `/_next`, `/images`, the site icons and the web manifest: pages, 404 pages (including unknown `/api/…` and file-like paths), redirects, RSC navigation, Server Action responses. With error tracking on: `connect-src` adds the Sentry project's ingest address, and `report-uri` / `report-to` send violations there |
| `Reporting-Endpoints` | `src/proxy.ts` | The same responses, only with error tracking on: names the Sentry endpoint for `report-to` |
| `Content-Security-Policy: default-src 'none'; …` (no scripts) | `next.config.ts` | Built assets (`/_next/static`), public photos (`/images`), the site icons (`/favicon.ico`, `/icon.png`, `/apple-icon.png`), the web manifest (`/manifest.webmanifest`, decision 0022), `/robots.txt`, `/sitemap.xml` and the dashboard's refresh call `/api/revalidate`; a missing photo gets a plain-text 404 |
| `Content-Security-Policy: script-src 'none'; frame-src 'none'; sandbox;` | Next.js image optimizer | `/_next/image` |
| `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin` | `next.config.ts` | All of the above |
| `Strict-Transport-Security` | **The HTTPS host** | All responses, once HTTPS is confirmed |
| HTTP → HTTPS redirect, TLS | **The HTTPS host** | — |

Rules for the host:

- Do **not** add a second `Content-Security-Policy` or `X-Frame-Options` at the CDN or host: two policies are both enforced, and a static one cannot carry the nonce.
- Do not cache page HTML at the CDN. Pages answer `Cache-Control: private, no-cache, no-store` because each nonce is single-use. Built assets are `immutable` and can be cached for a year; optimized images keep Next.js's 4-hour default.
- A side effect of `no-store` in the browser: some browsers do not keep such pages in their back/forward cache, so going back may load the page from the server again instead of restoring it instantly. With 18–28 ms responses this is a small delay, accepted for the nonce policy (decision 0014).
- A path with broken percent-encoding (for example `/ar/%E0%A4%A`) is rejected inside Next.js before the proxy and the header config run: it gets a 21-byte `Internal Server Error` in plain text **without** the security headers. Nothing leaks (a route check confirms the body stays generic), but if the host can add `X-Content-Type-Options` and `X-Frame-Options` to every response, enable that.
- A method other than `GET` or `HEAD` on an existing file (for example `POST /images/products/kitkat-cake.jpg`) gets a generic `Internal Server Error` from Next.js's file server, with the security headers and duplicate `Allow: GET` / `Allow: HEAD` lines. The same happened before Phase 7; nothing leaks (a route check confirms this). Bots sending such requests would set off 5xx alerts, so if the host or CDN can allow only `GET` and `HEAD` for `/images/*`, `/_next/static/*` and the site icons, enable that.
- Missing files answer a short plain-text 404 with `Cache-Control: no-store` (`src/lib/plain-not-found.ts`): photos under `/images`.

## 6. Logging and monitoring

- `next start` writes request errors to standard output and standard error. The host must keep these logs (at least 14 days).
- Add an uptime check on `https://<domain>/ar` (expects 200) and an alert on 5xx responses. Leave out `POST` requests to files from that alert, unless the host already refuses them (section 5).
- Never log form contents: the custom-order action stores and logs nothing, and it should stay that way.

### Error tracking (Sentry, decision 0018)

Both apps report errors to Sentry once `NEXT_PUBLIC_SENTRY_DSN` is set; without it nothing is loaded or sent. What is sent: the error, its stack trace, the page address **without** its query string, the browser's user agent and language, and the release (the Git commit). What is never sent: cookies (the dashboard's session), form contents (custom orders, passwords, two-step codes), request bodies, IP addresses, other request headers, local variable values and database query data. `@la-porta/domain/monitoring` sets this, and a second filter removes those fields from every event before it leaves.

- Server errors (pages, Server Actions, the proxy) are reported by `instrumentation.ts`. Errors in the browser are reported by a small SDK file (about 28 KB compressed) that loads after the page starts; a build without the DSN contains none of it. Errors only: no performance tracing, no session replay, no feedback widget.
- The storefront's page policy also reports its own violations to the same Sentry project (they appear as security issues there). Browsers send these on their own schedule, sometimes minutes later.

Setup, once, by the owner:

1. Create a Sentry account (the free Developer plan has 5,000 errors a month, one user and 30 days of history; checked 2026-12-07) and choose the data region (EU or US) when creating the organization; it cannot be changed later.
2. Create two projects of type Next.js: one for the storefront, one for the dashboard. Errors of the two apps then stay apart and each has its own limit settings.
3. In each project: Settings > Security & Privacy: turn on **Prevent Storing of IP Addresses** and keep the data scrubber on. Settings > Client Keys: copy the DSN.
4. On the host, set `NEXT_PUBLIC_SENTRY_DSN` for each app (its own project's DSN) and deploy again. For readable stack traces also set `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` for the build.
5. Add an alert rule (for example an e-mail on every new issue) and check that an error appears: the dashboard's browser console can trigger one with `setTimeout(() => { throw new Error('Sentry test') })`.
6. Stay on the free plan, or keep the pay-as-you-go budget at zero on a paid plan, so a burst of errors cannot cost money: past the monthly quota Sentry drops new errors until the next month.

## 7. Backup and recovery

- Code, content (JSON) and the approved photos (`public/images`) are in Git: the private GitHub repository is the backup. Recovery is a fresh build of a known commit.
- `private-assets/` (pending photos and review data) is **only on the owner's computer**, by design (decision 0010). Back it up separately (an encrypted external drive or private cloud folder), and run `pnpm verify:review-assets` after restoring it.
- Since the dashboard (decision 0017) the content lives in PostgreSQL (Neon) and uploaded photos in a Cloudflare R2 bucket (decision 0023). **Confirm Neon's restore window at deploy**: Neon keeps a history for instant restore to any moment inside it, 6 hours on the Free plan and 1 day by default (up to 7) on Launch (checked 2026-12-07). Choose the plan and window, then practise one restore into a new branch before launch. For anything older, schedule a `pg_dump` to storage the owner controls.
- Uploaded photos have no automatic second copy in the R2 bucket; keep the originals on the owner's side as well. A photo replaced or removed in the dashboard stays in the bucket (it costs nothing at this size).

## 8. Releases and rollback

1. Release only commits from the reviewed branch whose GitHub Actions run is green (section 2), after `pnpm verify:review-assets` on the owner's computer (it needs `private-assets/`, which CI does not have).
2. Keep the previous release available: on Netlify, an earlier deploy can be published again in one step (Deploys > the deploy > Publish deploy); on a Node.js host, keep the previous build in its own folder and switch back by restarting the old one.
3. To roll back: switch to the previous release, then confirm `/ar`, `/en`, a product page and the custom-order form load, and that the response headers match section 5.
4. If more than one instance runs, keep `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` unchanged across the rollback.

## 9. Pre-launch checklist

- [x] Host chosen; Node.js 26 and pnpm 12.23.0 available there (Netlify, decision 0020)
- [x] Domain chosen; DNS records created; HTTPS working; `http://` redirects to `https://` (2026-12-17)
- [x] HSTS enabled at the host (Netlify sends one year on its own, 2026-12-17)
- [ ] No extra CSP or `X-Frame-Options` added by the host or CDN; HTML not cached
- [ ] `private-assets/` not uploaded; backed up separately
- [ ] `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` set if more than one instance runs
- [ ] `pnpm check`, `pnpm test:routes` and `pnpm verify:review-assets` pass on the release commit
- [ ] Production headers checked on the real domain (pages, a 404, an image, a built file)
- [ ] Uptime check and log retention in place
- [ ] Sentry: two projects, IP addresses not stored, `NEXT_PUBLIC_SENTRY_DSN` set for each app before its build, an alert rule, and one test error seen (section 6)
- [ ] Neon plan and restore window chosen, and one restore practised (section 7)
- [ ] GitHub Actions green on the release commit
- [ ] Business details confirmed (prices for the 7 products still without one, and servings for the caramel cake, which the owner enters in the dashboard; Phase 6 questions). `noindex` was replaced by indexing on the shop's own address (decision 0021, 2026-12-17). The Messenger link, the FAQ answers and the About intro are editable in the dashboard and no longer block launch (2026-12-06)

## Blockers (need the owner)

- Error tracking: the code is ready (Sentry, decision 0018), off until the owner creates the Sentry projects and sets `NEXT_PUBLIC_SENTRY_DSN` (section 6). CSP violation reports go to the same project.
- Database backups: the Neon plan and its restore window (section 7).
- Open business content: prices and sizes for the 7 products still without a price, and the caramel cake's servings (content-gaps, section 7), and the custom-order questions from Phase 6 (decision 0013). Since 2026-12-06 the owner enters prices in the dashboard; the Messenger link stays hidden until it is added there, the FAQ answers the owner had not given send customers to WhatsApp, and the About intro can be rewritten in the dashboard settings.
