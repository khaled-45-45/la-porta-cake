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
- **Accounts:** e-mail and password. Passwords are hashed with scrypt. Sessions are random 256-bit tokens in an HTTP-only cookie; only their SHA-256 is stored. Five wrong passwords lock an address for 15 minutes. There is no public sign-up: the first owner is created on the command line, and owners add the others.
- **Publishing changes:** after every save the dashboard calls the storefront's `POST /api/revalidate` with a shared secret, and the storefront rebuilds its pages on their next visit. Pages for new products, categories and designs are built on their first visit. While the nonce policy of decision 0014 renders every page per request, a saved change already shows on the next page load (one database read per page view); the refresh call stays, so nothing breaks if pages are cached again later.
- **Photos:** photos uploaded from the dashboard go to Vercel Blob, as public files under `products/` or `designs/`. Uploading counts as the shop's approval (0006). Photos already in the repository keep their `/images/...` paths, and pending photos (0010) stay private.
- **Prices** are stored as whole fils (1 JOD = 1000 fils), so amounts are never rounded. Decision 0005 still applies: a price needs a recorded source. The dashboard never asks for it: when a price or serving size changes, the server records the signed-in account and the date (Asia/Amman), and keeps the earlier source when they do not change. Nobody can type someone else's name.

## Why

- **No separate API:** the dashboard and the site are the only clients. An API would add a third service to deploy and secure, with nothing gained yet. Because the storefront reads only through the repositories, an API can still be added later without changing pages.
- **Reading the database:** the catalogue is a few dozen records. Reading one validated snapshot per page render and answering it with the in-memory repositories keeps the Arabic-aware search, sorting and visibility rules identical to V1.
- **Accounts without a library:** they are about 150 lines on Node's own `crypto`, so there are no third-party sign-in services, tables or upgrade paths to follow.
- **Neon and Vercel Blob:** they fit the Vercel-ready hosting of 0008 and cost nothing at this size.

## Consequences

- **Setup for production:**
  - a Neon database (`DATABASE_URL`)
  - a Vercel Blob store (`BLOB_READ_WRITE_TOKEN`)
  - a shared `REVALIDATE_SECRET`
  - the dashboard deployed as a second Vercel project
- **Database changes:**
  - Schema changes are made in `packages/db/src/schema.ts`, followed by `pnpm db:generate` and then `pnpm db:migrate`.
  - `pnpm db:seed --yes` replaces all content with the JSON files, so after launch the database, not the JSON files, holds the live content.
- **Still out of scope:** custom orders stay on WhatsApp (0013). Approving the pending photos (0010) stays a repository task.
