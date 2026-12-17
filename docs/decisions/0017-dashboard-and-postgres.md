# 0017. Dashboard and PostgreSQL, without a separate API

- **Status:** Proposed, 2026-12-05. Awaiting the owner's review.
- **Supersedes:** the "admin + API" part of 0001 and the `DATA_SOURCE=api` plan in 0004. Builds on 0004, 0005, 0006 and 0008.

## Decision

- **Database:** PostgreSQL. Managed in production (Neon, which works with Vercel and has a free tier). For development, `pnpm db:dev` runs PGlite (PostgreSQL compiled to WebAssembly) behind the PostgreSQL protocol, so nothing has to be installed or signed up for.
- **`packages/db`:** the Drizzle ORM schema, SQL migrations (`drizzle/`), the seed from the V1 JSON files, the repositories, every dashboard write, accounts and sessions. Both apps use it; there is no separate API application.
- **Storefront:** `DATA_SOURCE=db` reads the database through `createDbRepositories`, which passes the same repository contract as the JSON repositories. `DATA_SOURCE=local` (the default) keeps reading the JSON files.
- **Dashboard (`apps/admin`):** a Next.js app in Arabic, on its own address. Server actions call `packages/db` directly.
- **Integrity:** every write is validated with the domain schemas, applied in a transaction, re-checked with the same consistency rules as the storefront (`findContentIssues`), recorded in an audit log, and only then committed. Content the site could not show is never saved.
- **Roles:**
  - *Owner:* everything, including prices, categories, store settings, FAQ, accounts and the audit log.
  - *Staff:* products except their sizes and prices, gallery designs and occasions.
  - Permissions are checked in `packages/db` on every write, not only by hiding buttons.
- **Accounts:** e-mail and password. Passwords are hashed with scrypt. Sessions are random 256-bit tokens in an HTTP-only cookie; only their SHA-256 is stored. There is no public sign-up: the first owner is created on the command line, and owners add the others.
- **Sign-in limits:** each attempt is counted in the database before it is checked. Five attempts per e-mail address and 20 per network address in 15 minutes; past that, sign-in waits until the window ends. Wrong codes count like wrong passwords. The network address comes from `x-real-ip`, then `x-forwarded-for`, which Vercel sets itself; IPv6 addresses count per /64 network. The limits live in PostgreSQL, so they work on any host and need no extra service. On a host that passes these headers through unchecked, the per-address limit can be dodged; the per-account limit still holds.
- **Two-step sign-in (added 2026-12-06):** time-based codes (TOTP, RFC 6238: SHA-1, 6 digits, 30 seconds) from any authenticator app, on Node's own `crypto`. Required for owners: until an owner has set it up, every page leads to «حماية الحساب» and every change is refused. Optional for staff. After the right password a 5-minute code step starts (its token is a short HTTP-only cookie, stored as SHA-256); a code is accepted once only, one step of clock drift either way. Setup ends with 10 one-time recovery codes (stored as SHA-256) and signs out other sessions. A user can renew the recovery codes or move to a new phone with a current code; an owner can turn it off for another account (lost phone); an owner who lost both runs `pnpm db:reset-two-step`, which needs database access. The TOTP keys are stored as they are in the database: anyone who can read the database could make codes, but would still need the password, whose hash is scrypt.
- **Audit log of accounts:** creating an account and every change to a role, activation, password or two-step sign-in is recorded with who did it and what changed (`detail`), as are sign-ins with a recovery code. Command-line changes have no user and say so.
- **Publishing changes:** after every save the dashboard calls the storefront's `POST /api/revalidate` with a shared secret, and the storefront rebuilds its pages on their next visit. Pages for new products, categories and designs are built on their first visit. While the nonce policy of decision 0014 renders every page per request, a saved change already shows on the next page load (one database read per page view); the refresh call stays, so nothing breaks if pages are cached again later.
- **Photos:** photos uploaded from the dashboard go to Vercel Blob, as public files under `products/` or `designs/` (since 0023: a Cloudflare R2 bucket, named by `PHOTOS_PUBLIC_HOST` instead of `BLOB_PUBLIC_HOST`). Uploading counts as the shop's approval (0006). Photos already in the repository keep their `/images/...` paths, and pending photos (0010) stay private.
  - The server reads the format (JPEG, PNG or WebP) and the size from the file's own bytes, applying the EXIF orientation of phone photos; what the browser says about the file is ignored. Anything else is refused, at most 4 MB and 200 to 10,000 pixels per side.
  - `BLOB_PUBLIC_HOST` names the shop's own store. The storefront's image optimizer fetches from that host only (any other Vercel Blob store answers 400, so the site cannot be used to serve someone else's files), and the dashboard refuses to save a photo address from anywhere else.
- **Prices** are stored as whole fils (1 JOD = 1000 fils), so amounts are never rounded. Decision 0005 still applies: a price needs a recorded source. The dashboard never asks for it: when a price or serving size changes, the server records the signed-in account and the date (Asia/Amman), and keeps the earlier source when they do not change. Nobody can type someone else's name.

## Why

- **No separate API:** the dashboard and the site are the only clients. An API would add a third service to deploy and secure, with nothing gained yet. Because the storefront reads only through the repositories, an API can still be added later without changing pages.
- **Reading the database:** the catalogue is a few dozen records. Reading one validated snapshot per page render and answering it with the in-memory repositories keeps the Arabic-aware search, sorting and visibility rules identical to V1.
- **Accounts without a library:** they are about 150 lines on Node's own `crypto`, so there are no third-party sign-in services, tables or upgrade paths to follow.
- **Neon and Vercel Blob:** they fit the Vercel-ready hosting of 0008 and cost nothing at this size.

## Consequences

- **Setup for production:**
  - a Neon database (`DATABASE_URL`)
  - a Vercel Blob store (`BLOB_READ_WRITE_TOKEN` for the dashboard, `BLOB_PUBLIC_HOST` for both apps)
  - an https `STOREFRONT_URL` for the dashboard (required in production)
  - a shared `REVALIDATE_SECRET`
  - the dashboard deployed as a second Vercel project
- **Database changes:**
  - Schema changes are made in `packages/db/src/schema.ts`, followed by `pnpm db:generate` and then `pnpm db:migrate`.
  - `pnpm db:seed --yes` replaces all content with the JSON files, so after launch the database, not the JSON files, holds the live content.
- **Still out of scope:** custom orders stay on WhatsApp (0013). Approving the pending photos (0010) stays a repository task.
