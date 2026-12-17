# 0019. Redesign: night first, the vitrine by day

- **Status:** Proposed, 2026-12-09. The owner asked for a new design of the whole site, liked two of three mocked directions (the white "vitrine" and the dark "ganache"), and pointed to another Jordanian cake shop's site for its layout patterns, to be followed in our own style. The owner chose the gate version and asked for it on the live site (2026-12-17).
- **Supersedes:** the "follows the device" part of 0016. The rest of 0016 (switch, cookie, no flash, no inline script) stands. Builds on 0011 (self-hosted fonts).

## Decision

- **Night is the site's own look and shows by default**, whatever the device prefers. A ganache page (warm black, `#17110e`), cocoa panels, cream text and a caramel accent (`#d9a465`, with dark text on it).
- **Day is the visitor's choice**: the "vitrine". A warm cream page (`#fcf5f1`), white cards, rosy panels, navy text (`#162038`) and a cherry accent (`#c8203a`, with white text on it).
- The header switch stays "الوضع الليلي" / "Night mode", pressed by default. Choosing day stores `theme=light`; going back to night deletes the cookie. An old `theme=dark` cookie still shows night. The server reads the cookie and renders `<html data-theme="light">` only for day.
- **Deep areas** (`palette-deep`: the footer, the shop-window strip, the occasion card) stay dark in both palettes: navy by day, near black at night.
- **One family, Alexandria**, self-hosted (0011), for headings and text in both languages: ExtraBold for big headings, Bold for small ones. Marcellus is removed from the storefront.
- **The home page opens with a photo slideshow** instead of a headline (the owner, after the reference's opening, 2026-12-09): one big photo at a time, fading to the next every 5 seconds, with the cake's name (a design and its occasions, or a ready product and its price) and a link to it. It shows designs and ready products that the rows below do not. The headline stays for screen readers and search engines. A pause button stops it, it never starts for visitors who ask for reduced motion, it holds under the pointer or keyboard focus, and it stops once a visitor moves it with an arrow or a dot.
- **One gate drawn over the top** (the owner, 2026-12-09: one big door taking the whole top, drawn light, not a built castle; he picked the simpler of two pictures he made): a crown on every page above the header (a shallow pediment with the doorway mark, on a cornice ending in scrolls); the header pill sits under it like the gate's beam; on the home page two Ionic columns and an arch frame the slideshow, the arch being the photo's own edge. Thin lines in the `gate` colour (mauve by day, taupe at night). The cake's name sits on a frosted card on the photo, in the `palette-photo` colours (the same in both palettes, checked on the darkest backdrop).
- **Cake photos repeat the gate, lighter** (the owner, 2026-12-10: same idea on the cakes, but light so it takes no room): product, design, category and decoration photos have the gate's arch top and one thin `gate` line just outside it, with a short bar where the curve springs (a hint of the capitals). No columns, so a card gains only a few pixels. The availability badge moved to the foot of the photo, since the arch takes the top corners.
- **Layout patterns** taken from the reference, drawn our own way: a floating header that stays on screen; the shop's sections as doors with their item counts; the shop window as one shelf per section, its ready products standing on a shelf with a price card under each, and a "see all" link per shelf (and per designs row). On phones a shelf scrolls sideways. Nothing of the reference's branding, photos or copy is used.

## Why

- The owner picked the dark direction and the vitrine together; night first with the vitrine by day keeps both without making a third look.
- Every product photo has the same pink backdrop. Warm black and caramel sit well beside it by night, and warm cream by day.
- A floating header keeps "order on WhatsApp" one tap away on every screen. Per-section shelves show what is in the shop before any click, which the old home page did for one section only.

## Consequences

- The token names stay roles (cream = page, rose = accent, …), so components did not change names. `tokens.ts` holds the day palette, the night palette and the deep-area overrides; `tokens.test.ts` keeps them in sync with `globals.css` and checks WCAG contrast for every text and focus-ring pair, deep areas included.
- `prefers-color-scheme` is no longer read. Visitors who want the light page press the switch once; the choice lasts a year.
- `html` has `scroll-padding-top`, so anchored headings and focused elements are not hidden under the floating header. The phone menu scrolls inside itself on short screens.
- `scripts/check-routes.mjs` checks that the switch is pressed by default and that the footer is a deep area.
