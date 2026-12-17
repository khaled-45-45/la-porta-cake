# 0020. Free hosting on Netlify

- **Status:** Approved by the owner, 2026-12-16 (free hosting; he pays for the domain only).
- **Builds on:** 0008 (local first, Vercel-ready), 0017 (dashboard and PostgreSQL). Replaces Vercel as the planned host.

## Decision

- Both apps run on **Netlify's free plan**, one site each, deployed from GitHub: the storefront from `apps/storefront`, the dashboard from `apps/admin`. Settings live in each app's `netlify.toml`; the steps are in docs/deployment.md.
- The database is **Neon's free plan**, in AWS US East 2 (Ohio), next to Netlify's default function region.
- The domain is bought separately (Cloudflare, DNS only) and pointed at the storefront site.
- Photo uploads from the dashboard stay off until a free photo store is chosen; the photos in `public/images` keep working. (Chosen in 0023: Cloudflare R2.)

## Why

- Vercel's free Hobby plan is for non-commercial use only, and a shop's site counts as commercial (Vercel's fair-use rules and staff answers, checked 2026-12-16). Vercel Pro costs $20 a month, which the owner declined for a new site with little traffic.
- Netlify's free plan allows commercial sites (Netlify staff answer), supports Next.js 16 including the proxy, and builds with Node.js 26.
- Cloudflare Workers' free plan was ruled out: 10 ms of CPU per request and a 3 MB size limit do not fit a Next.js app that renders every page per request (0014). Free hosts that sleep when idle (Render, Koyeb) make the first visitor wait many seconds.

## Consequences

- **Credits:** 300 a month; when they run out, every site shows "Site not available" until the next month. Production deploys cost 15 credits each, so each app builds only when its own files, `packages/` or the dependencies change (`scripts/netlify-ignore.sh`), and changes are merged in batches. Traffic is cheap at a small shop's size; a sudden rush (for example a paid campaign) should be checked against the usage page first.
- **Region:** free-plan functions run in Ohio only, so a visitor in Jordan waits for one trip there per page; built files and images come from Netlify's CDN. Moving the functions to Frankfurt needs a paid plan.
- **Photos uploaded from the dashboard** need a store that works outside Vercel; until then `BLOB_*` stays unset and the upload buttons stay off. Superseded by 0023 (Cloudflare R2), which also removes `@vercel/blob`.
