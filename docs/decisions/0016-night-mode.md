# 0016. Night mode: follows the device, with a switch in the header

- **Status:** Proposed, 2026-11-28. Requested in conversation ("a black theme", as a night mode next to the current look, with a switch). Awaiting the owner's review.
- **Supersedes:** none. Builds on 0011 and 0014; changes the "no cookies" note of 0015.
- **Superseded in part by 0019 (2026-12-09):** night is now the default and the device setting is no longer read; the palettes are the redesign's.

## Decision

- The site has two palettes. **Day** is the approved prototype's, unchanged. **Night** gives every colour the same role on a near-black page (`#0e0c0b`):
  - Cards, sections and fields turn dark, and the text turns light.
  - Ink areas (dark buttons, selected chips, the CTA band) turn light with dark text, as they stand out from the day page.
  - Rose stays the brand accent. Its buttons keep dark text in both palettes (`on-rose`).
  - The footer keeps the day palette (`palette-day`). It stays the near-black band it is by day, set off from the night page by its top rule.
- Without a choice, the site follows the device (`prefers-color-scheme`).
- A switch in the header, next to the language switch and visible at every width, turns night on or off. It is a toggle button named "الوضع الليلي" / "Night mode" with `aria-pressed`. Its moon is filled at night, drawn by CSS from the palette, so it is right before the page's JavaScript runs.
- **The choice is stored in a first-party cookie**, `theme=dark` or `theme=light`, set only by the switch in the browser:
  - It is `Path=/`, `SameSite=Lax`, `Secure` on HTTPS, and lasts one year.
  - Choosing what the device already shows deletes it, so the site follows the device again.
  - The server reads it and renders `<html data-theme="…">`, so the page arrives in the chosen palette: no flash, and no inline script (0014). Any other value is ignored.
  - The server never sets a cookie.
- Colours are defined once per palette in `globals.css` (`--lp-*`), and Tailwind's colour utilities read them directly (`@theme inline`). `src/design/tokens.ts` holds the same two palettes.

## Why

- The owner asked for a black theme. It is kept beside the approved day design rather than replacing it, and visitors whose phones are set to dark get it without looking for it.
- A cookie read on the server shows the chosen palette on the first paint. `localStorage` would need an inline script before the page draws, which the nonce policy (0014) would have to allow.

## Consequences

- The site now has one cookie, the visitor's own palette choice. It holds nothing else, is never sent to anyone but this site, and exists only after the visitor uses the switch.
- Every text and focus-ring colour pair is checked for WCAG contrast in both palettes (`tokens.test.ts`: AA 4.5:1 for text, 3:1 for focus rings). The test also keeps `globals.css` and `tokens.ts` in sync, and checks that the two night blocks (switch and device) are identical.
- `scripts/check-routes.mjs` checks the switch on both home pages. It also checks that the shop arrives in the palette its cookie names, that other values are ignored, and that no response sets a cookie.
- Photos, the Google map (0015) and the payment note are unchanged; photos keep their own backgrounds.
- Browsers without `matchMedia` show day until the visitor chooses.
