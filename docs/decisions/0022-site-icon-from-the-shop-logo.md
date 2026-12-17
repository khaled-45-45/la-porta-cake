# 0022. Site icon from the shop's logo

- **Status:** Proposed, 2026-12-17 (the owner sent his logo and agreed the plan; merge on his go).
- **Builds on:** 0006 (photo policy), 0014 (file policy outside the proxy), 0021 (the shop's address). Replaces the plain 404 that `/favicon.ico` answered until now.

## Decision

The owner's logo is a photo: a cake on black inside a pink ring, "LA PORTA" in white slab capitals and "CAKE" in pink. It stays a photo wherever it is large enough to read, and a small drawing stands in for it where it is not.

- **Tab icon** (`apps/storefront/src/app/icon.png` 192 px, `favicon.ico` 16/32/48): a drawing, not the photo, because at 16 px the photo is a blur and its text cannot be read. The owner had Codex draw the logo's cake (pink mousse, dark sugared berries, white plate) on black inside a pink ring, and picked one of three drawings over an "LP" monogram and a hand-coded cake. The drawing was only cleaned: an exact round edge, opaque inside, no stray pixels outside. The dashboard uses the same two files.
- **Home-screen icons** (`app/apple-icon.png` 180 px; `public/images/brand/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` in the web manifest): the logo photo itself, cropped round at the outer edge of its pink ring and lightly sharpened, nothing else changed. The Apple icon and the maskable icon put it on black (the logo's own background); the maskable one keeps it inside Android's safe circle (80 %).
- **Share picture** (`public/images/brand/share.jpg`, 1200 × 630, about 57 KB): the round logo centred on black, as `og:image` on every page with its full address on https://laportacake.com. WhatsApp, Facebook and Telegram show it under a shared link; a page's own title still comes with it.
- **Web manifest** (`app/manifest.ts`): name, the three icons, `start_url: /` (the proxy picks the language) and `display: browser`, so a home-screen shortcut opens the ordinary site in the browser.
- `/favicon.ico`, `/icon.png`, `/apple-icon.png` and `/manifest.webmanifest` are answered at the root, outside the proxy, under the no-script file policy (0014). The files under `/images/brand/` are the only public files that are not catalogue photos; the content test lists them by name.

## Why

- The owner asked for his own logo, not the doorway mark of the design.
- A photo cannot become a faithful SVG: tracing it would redraw the cake. Keeping the photo where it is large, and a simple mark where it is tiny, keeps the logo as he made it.
- Next.js's file conventions write the `<link>` tags and cache-busting addresses themselves. The manifest's icons live under `/images`, which is already served outside the proxy with the file policy.

## Consequences

- A new logo means new files: a new tab drawing, and the photo icons cropped again from the new logo at the same sizes.
- Browsers and WhatsApp cache icons and link previews for a while; a change shows late for people who already visited or shared the link.
- `pnpm test:routes` checks the `<link>` tags, the four root files, the manifest's icons and the share picture.
- Still not done: a share picture per product (the product's own photo) and structured data (JSON-LD), blueprint section 9.
