# Architectural decision records

Each record states one decision, why it was made, and what follows from it. Records are not edited after approval; a later record supersedes an earlier one.

| # | Decision | Status | Date |
|---|---|---|---|
| [0001](0001-v1-architecture-and-stack.md) | V1 architecture and technology stack | Approved | 2026-11-24 |
| [0002](0002-node-26-and-pnpm-without-turborepo.md) | Node.js 26, pnpm workspaces, no Turborepo in V1 | Approved | 2026-11-24 |
| [0003](0003-locale-routing-and-number-format.md) | Locale routing (`/` → `/ar`) and Western digits | Approved | 2026-11-24 |
| [0004](0004-data-access-through-repositories.md) | Data access through repositories with structured local data | Approved | 2026-11-24 |
| [0005](0005-business-data-integrity-and-missing-prices.md) | No invented business data; "Price on request" | Approved | 2026-11-24 |
| [0006](0006-photo-and-content-policy.md) | Photo and content policy | Approved | 2026-11-24 |
| [0007](0007-map-link-only.md) | Google Maps link only, no embedded map | Superseded by 0015 | 2026-11-24 |
| [0008](0008-hosting-local-first-vercel-ready.md) | Local development first, Vercel-ready | Approved | 2026-11-24 |
| [0009](0009-git-repository.md) | Git repository `la-porta-cake`, private | Approved | 2026-11-24 |
| [0010](0010-pending-images-private-and-out-of-git.md) | Pending images stay outside the public folder and outside Git | Approved | 2026-11-24 |
| [0011](0011-self-hosted-fonts.md) | Self-hosted fonts | Approved | 2026-11-25 |
| [0012](0012-locale-redirect-and-detection.md) | Temporary root redirect and no language detection | Approved | 2026-11-25 |
| [0013](0013-custom-order-inquiries-over-whatsapp.md) | Custom-order inquiries prepared on the server, sent over WhatsApp | Proposed | 2026-11-26 |
| [0014](0014-nonce-csp-and-per-request-rendering.md) | Nonce-based Content Security Policy and per-request rendering | Proposed | 2026-11-26 |
| [0015](0015-embedded-google-map-on-contact-page.md) | The shop's Google map embedded on the contact page | Proposed | 2026-11-28 |
| [0016](0016-night-mode.md) | Night mode: follows the device, with a switch in the header | Partly superseded by 0019 | 2026-11-28 |
| [0017](0017-dashboard-and-postgres.md) | Dashboard and PostgreSQL, without a separate API | Proposed | 2026-12-05 |
| [0018](0018-error-tracking-and-ci.md) | Error tracking with Sentry, off until configured, and checks on GitHub | Proposed | 2026-12-07 |
| [0019](0019-redesign-night-first.md) | Redesign: night first, the vitrine by day | Proposed | 2026-12-09 |
| [0020](0020-free-hosting-on-netlify.md) | Free hosting on Netlify (Vercel Hobby forbids shop sites) | Approved | 2026-12-16 |
| [0021](0021-search-engines-on-the-shop-domain.md) | Search engines: the shop's own address only | Proposed | 2026-12-17 |
| [0022](0022-site-icon-from-the-shop-logo.md) | Site icon from the shop's logo | Proposed | 2026-12-17 |
| [0023](0023-photo-uploads-on-cloudflare-r2.md) | Photo uploads on Cloudflare R2 | Approved | 2026-12-17 |
| [0024](0024-dashboard-on-cloudflare-workers.md) | The dashboard on Cloudflare Workers (free plan, trial first) | Accepted | 2026-12-18 |
| [0025](0025-storefront-on-cloudflare-workers.md) | The shop on Cloudflare Workers (Netlify credits ran out) | Approved | 2026-12-18 |
| [0026](0026-shop-page-cache-on-cloudflare.md) | The shop's page cache on Cloudflare (free plan CPU limit) | Approved | 2026-12-19 |
