# 0021. Search engines: the shop's own address only

- **Status:** Proposed, 2026-12-17 (launch on laportacake.com).
- **Builds on:** 0003 (locale routing), 0014 (per-request rendering), 0020 (Netlify). Replaces the `noindex` every page carried until launch.

## Decision

- The shop's one public address is **https://laportacake.com** (`SITE_ORIGIN` in `apps/storefront/src/lib/seo.ts`). `www.laportacake.com` is redirected to it by the host.
- Pages are indexed only when the request arrives on that address (its `Host` header). The Netlify address (`laportacake.netlify.app`), deploy previews and local servers answer `noindex, nofollow`, and their `/robots.txt` disallows everything. There is no host setting to forget.
- Every public page has a canonical link to its address on https://laportacake.com, without query strings (shop filters, the custom-order design). The language alternates (hreflang `ar`, `en`, `x-default`) stay where they already were: next-intl's `Link` header.
- `/robots.txt` on the shop's address allows everything and names `/sitemap.xml`. The sitemap lists every public page in Arabic and English, each with its other language, built per request from the same data as the pages, so a product added or hidden in the dashboard is listed or dropped at once.
- Both files are answered at the root, outside the proxy (no locale redirect), under the no-script file policy.

## Why

- A rule in the code cannot be forgotten on a new host or a new preview, and fails safe: if the host name ever differed, pages would only stay out of search results, as before launch.
- Netlify's own address serves the same site. Without this, search engines could index it as a copy of the shop.
- A sitemap generated from the database keeps up with the dashboard without a new deploy (each costs credits, 0020).

## Consequences

- A change of domain is a code change (`SITE_ORIGIN`), followed by Search Console on the new address.
- `pnpm test:routes` checks both sides by sending `Host: laportacake.com` to the local server.
- Not done yet: structured data (JSON-LD) from the blueprint (section 9). A site-wide Open Graph image (the logo) came with decision 0022.
