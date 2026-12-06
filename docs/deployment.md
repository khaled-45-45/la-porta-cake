# Deployment readiness

Status (Phase 7, 2026-11-26): the storefront builds and runs as a production server locally and passes every check below. **It is not deployed.** No host, domain or DNS has been chosen or configured; those are the owner's decisions and are listed as blockers at the end. Hosting follows decision 0008 (local first, ready for Vercel or any Node.js host).

## 1. What the site needs to run

| Item | Requirement |
|---|---|
| Runtime | A Node.js server. Every page renders per request (the CSP nonce, decision 0014), so a static export or a CDN-only host does not work |
| Node.js | 26.x (`engines`: `>=26.0.0 <27.0.0`; installs refuse other versions) |
| pnpm | 12.23.0 (`packageManager`; `engineStrict: true`) |
| Memory and CPU | Small: one process serves the whole site. Local median response 18–28 ms per page |
| Database, storage, accounts, payment | None in V1 |
| Outbound network | None at runtime. WhatsApp, Instagram, Facebook and Maps are links the visitor opens |

## 2. Build and start

```sh
pnpm install --frozen-lockfile     # exact versions from pnpm-lock.yaml; dependency install scripts stay blocked
pnpm check                         # format, lint, types, unit tests, build, production route checks
pnpm build                         # production build of all packages
pnpm --filter @la-porta/storefront start -p 3000      # next start, NODE_ENV=production
```

- Run `pnpm check` and `pnpm verify:review-assets` before every release; both must pass.
- The build is reproducible from Git alone: a fresh copy of the tracked files installs offline from the lockfile and passes `pnpm check` (checked in Phases 3–7).
- **Do not upload `private-assets/`.** It is outside `public/` and outside Git (decision 0010). Deploying from Git cannot include it; deploying from a local folder must exclude it.

## 3. Environment variables

No variable is required for the storefront alone (the dashboard needs the database ones). `.env.example` lists them; `src/instrumentation.ts` checks the settings when the server starts and stops it on a wrong value.

| Variable | When | Value |
|---|---|---|
| `DATA_SOURCE` | Optional | `local` (default, the JSON files) or `db` (PostgreSQL, decision 0017) |
| `DATABASE_URL` | With `DATA_SOURCE=db` and for the dashboard | The PostgreSQL address, kept in the host's secret settings |
| `REVALIDATE_SECRET` | With the dashboard | At least 32 characters, the same in both apps. Without it `/api/revalidate` answers 404 |
| `STOREFRONT_URL` | Dashboard, required in production | The storefront's https origin, e.g. `https://laportacake.com`. The dashboard refuses to start in production without it or with `http://` (except localhost), because the refresh call carries `REVALIDATE_SECRET` |
| `BLOB_READ_WRITE_TOKEN` | Dashboard only, for photo uploads | The Vercel Blob store's token |
| `BLOB_PUBLIC_HOST` | Both apps, with photo uploads | The Blob store's public host, e.g. `abc123.public.blob.vercel-storage.com` (not secret). The storefront's image optimizer accepts photos from this host only, and the dashboard saves photos from it only. Without it no uploaded photo is shown and uploads stay off |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | Only with more than one server instance | A random key, the same on every instance, kept in the host's secret settings. Without it, instances reject each other's form posts after a redeploy |

No `NEXT_PUBLIC_` variable exists; anything with that prefix would be copied into the browser bundle.

## 4. HTTPS, domain and DNS

- HTTPS is required before launch. The host must redirect `http://` to `https://` and renew the certificate.
- Decide one canonical host name (with or without `www`) and redirect the other to it.
- DNS records follow the chosen host's instructions (A/AAAA or CNAME).
- Once HTTPS works on the final domain, enable **HSTS at the host**: `Strict-Transport-Security: max-age=63072000; includeSubDomains`. Start with a short `max-age` (for example one day) and raise it after a week without problems. Add `preload` only as a separate, deliberate decision; it is hard to undo.
- The app does not send HSTS itself (a route check confirms this), so it cannot lock a non-HTTPS environment.
- Pages are marked `noindex` until launch (`[locale]/layout.tsx`); removing that is part of the launch SEO work.

## 5. Security headers: who sends what

Every page, redirect and file response carries exactly one Content Security Policy. `pnpm test:routes` checks each type below on a real production server.

Two kinds of short plain-text error carry no policy, because Next.js answers them itself:

- The image optimizer's error answers, for example a 400 for a width or URL it does not allow, or a 404 for a missing photo. They keep the other security headers in the table.
- A path with broken percent-encoding. It gets no headers at all (see the rules below).

Neither contains markup or details from the server.

| Header | Sent by | Responses |
|---|---|---|
| `Content-Security-Policy` with a per-request nonce | `src/proxy.ts` | Every path outside `/_next`, `/images` and `/favicon.ico`: pages, 404 pages (including unknown `/api/…` and file-like paths), redirects, RSC navigation, Server Action responses |
| `Content-Security-Policy: default-src 'none'; …` (no scripts) | `next.config.ts` | Built assets (`/_next/static`), public photos (`/images`), `/favicon.ico` and the dashboard's refresh call `/api/revalidate`; a missing photo and the missing icon get a plain-text 404 |
| `Content-Security-Policy: script-src 'none'; frame-src 'none'; sandbox;` | Next.js image optimizer | `/_next/image` |
| `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin` | `next.config.ts` | All of the above |
| `Strict-Transport-Security` | **The HTTPS host** | All responses, once HTTPS is confirmed |
| HTTP → HTTPS redirect, TLS | **The HTTPS host** | — |

Rules for the host:

- Do **not** add a second `Content-Security-Policy` or `X-Frame-Options` at the CDN or host: two policies are both enforced, and a static one cannot carry the nonce.
- Do not cache page HTML at the CDN. Pages answer `Cache-Control: private, no-cache, no-store` because each nonce is single-use. Built assets are `immutable` and can be cached for a year; optimized images keep Next.js's 4-hour default.
- A side effect of `no-store` in the browser: some browsers do not keep such pages in their back/forward cache, so going back may load the page from the server again instead of restoring it instantly. With 18–28 ms responses this is a small delay, accepted for the nonce policy (decision 0014).
- A path with broken percent-encoding (for example `/ar/%E0%A4%A`) is rejected inside Next.js before the proxy and the header config run: it gets a 21-byte `Internal Server Error` in plain text **without** the security headers. Nothing leaks (a route check confirms the body stays generic), but if the host can add `X-Content-Type-Options` and `X-Frame-Options` to every response, enable that.
- A method other than `GET` or `HEAD` on an existing file (for example `POST /images/products/kitkat-cake.jpg`) gets a generic `Internal Server Error` from Next.js's file server, with the security headers and duplicate `Allow: GET` / `Allow: HEAD` lines. The same happened before Phase 7; nothing leaks (a route check confirms this). Bots sending such requests would set off 5xx alerts, so if the host or CDN can allow only `GET` and `HEAD` for `/images/*`, `/_next/static/*` and `/favicon.ico`, enable that.
- Missing files answer a short plain-text 404 with `Cache-Control: no-store` (`src/lib/plain-not-found.ts`): photos under `/images` and `/favicon.ico` (the site has no icon yet).

## 6. Logging and monitoring

- `next start` writes request errors to standard output and standard error. The host must keep these logs (at least 14 days).
- Add an uptime check on `https://<domain>/ar` (expects 200) and an alert on 5xx responses. Leave out `POST` requests to files from that alert, unless the host already refuses them (section 5).
- Not set up yet (decisions for the owner): an error-tracking service, and a CSP violation reporting endpoint (`report-to`). Without an endpoint, violations show only in visitors' browser consoles.
- Never log form contents: the custom-order action stores and logs nothing, and it should stay that way.

## 7. Backup and recovery

- Code, content (JSON) and the approved photos (`public/images`) are in Git: the private GitHub repository is the backup. Recovery is a fresh build of a known commit.
- `private-assets/` (pending photos and review data) is **only on the owner's computer**, by design (decision 0010). Back it up separately (an encrypted external drive or private cloud folder), and run `pnpm verify:review-assets` after restoring it.
- There is no database or uploaded data to back up in V1.

## 8. Releases and rollback

1. Release only commits from the reviewed branch, after `pnpm check` and `pnpm verify:review-assets`.
2. Keep the previous release available: on Vercel, an earlier deployment can be promoted again in one step; on a Node.js host, keep the previous build in its own folder and switch back by restarting the old one.
3. To roll back: switch to the previous release, then confirm `/ar`, `/en`, a product page and the custom-order form load, and that the response headers match section 5.
4. If more than one instance runs, keep `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` unchanged across the rollback.

## 9. Pre-launch checklist

- [ ] Host chosen; Node.js 26 and pnpm 12.23.0 available there
- [ ] Domain chosen; DNS records created; HTTPS working; `http://` redirects to `https://`
- [ ] HSTS enabled at the host (short `max-age` first)
- [ ] No extra CSP or `X-Frame-Options` added by the host or CDN; HTML not cached
- [ ] `private-assets/` not uploaded; backed up separately
- [ ] `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` set if more than one instance runs
- [ ] `pnpm check`, `pnpm test:routes` and `pnpm verify:review-assets` pass on the release commit
- [ ] Production headers checked on the real domain (pages, a 404, an image, a built file)
- [ ] Uptime check and log retention in place
- [ ] Business details confirmed (prices for the 7 products still without one, and servings for the caramel cake, which the owner enters in the dashboard; Phase 6 questions) and `noindex` removed at launch. The Messenger link, the FAQ answers and the About intro are editable in the dashboard and no longer block launch (2026-12-06)

## Blockers (need the owner)

- Hosting provider, domain name and DNS access.
- Confirmation that the final domain is HTTPS-only, before HSTS is turned on.
- Monitoring choices: error tracking and CSP violation reporting.
- Open business content: prices and sizes for the 7 products still without a price, and the caramel cake's servings (content-gaps, section 7), and the custom-order questions from Phase 6 (decision 0013). Since 2026-12-06 the owner enters prices in the dashboard; the Messenger link stays hidden until it is added there, the FAQ answers the owner had not given send customers to WhatsApp, and the About intro can be rewritten in the dashboard settings.
