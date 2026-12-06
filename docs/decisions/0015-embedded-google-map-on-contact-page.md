# 0015. The shop's Google map embedded on the contact page

- **Status:** Proposed, 2026-11-28. The owner sent the map's embed code in conversation and asked for the map on the site. Awaiting the owner's review.
- **Supersedes:** 0007 (Google Maps link only). Changes the `frame-src` of 0014.

## Decision

- The contact page shows the shop's Google map below the address, hours and delivery. It is the `src` of the embed code the owner sent ("Laporta cake", satellite view), stored as given in `settings.json` (`mapEmbedUrl`).
- The written address and the "Open in Google Maps" link (`mapsUrl`) stay. The home page and the footer keep the link only.
- The schema accepts only a Google Maps embed address (`https://www.google.com/maps/embed?pb=…`, letters, digits and `!.%_-` only), or `null`, which shows the link alone.
- The page policy (0014) frames that address and nothing else: `frame-src https://www.google.com/maps/embed`, path included. It is in every page's policy because after client-side navigation the browser keeps the policy of the first page loaded; a per-page policy would block the map when a visitor reaches the contact page from another page.
- The frame is lazy-loaded, has a title in each language, sends the referrer as the embed code does (`strict-origin-when-cross-origin`), and is sandboxed: `allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox`. The map runs and its "Open in Google Maps" button opens a new tab; it cannot navigate the site's page, submit forms or open dialogs.
- No Maps API key: the embed code needs none.

## Why

- The owner asked for the map and sent its embed code.
- An embed shows where the shop is without leaving the site; the link alone needed a tap through to Google Maps.

## Consequences

- When a visitor scrolls near the map, the browser loads Google's map page in the frame. Google then receives the visitor's IP address and browser details, and may set cookies inside the frame. This happens on the contact page only; no other page loads anything from Google. The site's own only cookie is the visitor's day or night choice (decision 0016).
- The map's language follows the embed code (Arabic), on the English page too. The owner can send an English embed code, or an updated one, by replacing `mapEmbedUrl`.
- `src/content/content.test.ts` checks the stored address; `info-pages.test.tsx` checks the frame's attributes in both languages; `csp.test.ts` and `scripts/check-routes.mjs` check that `frame-src` is exactly the embed address, that the contact page has exactly this one frame, and that no other reachable page has a frame.
