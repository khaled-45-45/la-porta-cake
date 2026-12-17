# Storefront components

Inventory of the storefront's reusable components (Phases 3 and 4). Each component's file starts with a comment describing its purpose, accessibility behaviour and prototype source. Dev-only previews of all of them, with real data, are at `/ar/design-system` and `/ar/design-system/composites` (both answer 404 in production).

Rules that apply to all of them:

- Server components by default. The only client components are those that hold state: `LanguageSwitcher`, `ThemeToggle`, `MainNav`, `MobileMenu`, `HeroSlideshow`, `CatalogBrowser`, `DesignGallery`, `CustomOrderForm`.
- No component reads content files. Data comes from the repositories (`getRepositories()` in `@/lib/data`) and is passed in as props. A lint rule enforces this.
- Presentation rules live in `src/lib`, not in components: visibility and price (`lib/catalog.ts`, server only), filtering (`lib/filters.ts`), routes (`lib/routes.ts`), formatting (`lib/format.ts`).
- Browser code imports only types from `@la-porta/domain`, plus the zod-free entries `@la-porta/domain/locale` and `@la-porta/domain/search`. A lint rule and the bundle check in `pnpm test:routes` enforce this.
- Logical direction classes only (`ms-`, `ps-`, `start-`), so Arabic and English share one layout. Tests check every component in both directions.
- Focus rings are rose-ink on the page and cards; ink areas (the footer, ink sections, dark buttons) add `focus-ring-on-dark` for rose-soft, so every ring reaches 3:1 (WCAG 1.4.11). `tokens.test.ts` checks each ring colour against its background, in every palette.
- Colours come from the night palette (the default) or the day palette (decisions 0016 and 0019). Use the colour utilities (`bg-cream`, `text-ink`, …), never hex values, so both palettes apply. `palette-deep` marks a deep area (the footer, the shop-window strip, the occasion card): `bg-ink` there stays dark in both palettes. Rose (accent) buttons use `text-on-rose`: dark on caramel at night, white on cherry by day. The `night:` variant is for what a colour alone cannot do (the light on the shop window, the shelf).

## Primitives (`components/ui`, Phase 3)

| Component | Purpose |
|---|---|
| `Button`, `buttonClassName` | Dark, line, rose and light buttons; renders a link when given `href` |
| `Chip`, `chipClassName` | Selectable filter option (`aria-pressed`); chip-styled links |
| `AvailabilityBadge` | Ready, preorder, unavailable, seasonal: told apart by shape and word |
| `PriceTag` | Confirmed price with Western digits ("9", "1.50", as the menus print them), with its unit ("JOD 7 per kg") or the people it serves ("JOD 9, serves 12") when recorded; or "Price on request" |
| `ImagePlaceholder` | Labelled "no photo yet" frame |
| `ArchFrame` | The doorway arch (`ARCH_TOP`, the hero opening's curve). `outlined` draws the gate's thin line just outside it, with a short capital bar on each side: a light copy of the hero gate without columns. Used on product, design, category and decoration photos |
| `Container`, `Section`, `SectionHeading` | Page width, bands, section titles (with an optional action) |
| `Field`, `Label`, `Input`, `Textarea` | Form controls with linked hints and errors |
| `SkipLink`, `VisuallyHidden` | Accessibility helpers |
| `LanguageSwitcher` | Same page in the other language, keeping the query (the custom-order form keeps its chosen design) |
| `ThemeToggle` | Night mode on or off: a toggle button with `aria-pressed`, pressed by default; stores day in the `theme` cookie and clears it on the way back to night (decisions 0016, 0019) |
| `TextLink`, `textLinkClassName` | Inline link with the rose underline (prototype `.tlink`); internal paths keep the language (Phase 5) |

## Site shell (`components/site`, Phase 4)

| Component | Purpose |
|---|---|
| `SiteHeader` | Logo, main navigation, night-mode and language switches, WhatsApp button (outlined). A floating pill under the crown that stays at the top (decision 0019) |
| `SiteCrown` | The pediment over every page, above the header: a shallow curve with the doorway mark, on a cornice ending in scrolls. Thin `gate` lines, decoration only (aria-hidden), drawn left to right in both languages |
| `BrandLink` | Doorway mark and "La Porta", linking home |
| `MainNav` | Desktop links from 1100px; `aria-current` on the current section |
| `MobileMenu` | Menu button and panel below 1100px: a disclosure with `aria-expanded`, Escape to close, closes on navigation |
| `SiteFooter` | Brand, visit details and hours, contact links, page links, payment note; all from the store settings |
| `useOpeningHoursLines` | The opening hours as sentences, shared by the footer and the home page (Phase 5) |

## Products (`components/catalog`)

| Component | Purpose |
|---|---|
| `ProductCard` | Photo (or placeholder) in the outlined arch, standing on a shelf with its availability at its foot, then a price card with the name and price; links to the product page. The link is named by the product name, with availability and price as its description. Draws nothing for an inactive product |
| `ProductImage` | Photo in a fixed-ratio frame via `next/image`, or the placeholder |
| `ProductPhotos` | Client: a product page's photos when there are several. The big photo, and a small copy of each below it as a button (`aria-pressed`) that shows it big. Receives only the approved photos' address and text |
| `ProductPrice` | A card's prices (`cardPrices` in `lib/catalog.ts`): the default size, or else every priced size on its own line, so a cake in two sizes shows both; or "Price on request" |
| `ProductAvailability` | Badge, optionally with what it means |
| `AvailabilityLegend` | All states and their meaning |
| `CategoryNav` | Chip-styled links between the shop and its categories |
| `CatalogBrowser` | Client: search, category chips, "Ready only", live count, empty state |
| `ProductCatalog` | Server entry point: renders the cards and hands them to `CatalogBrowser`. With a single category (a category page) the section chips are left out |
| `ProductMenu` | A category grouped by availability: in the shop, made to order, seasonal (category layout `menu-list`, Phase 5) |

## Designs (`components/designs`)

| Component | Purpose |
|---|---|
| `DesignCard` | Photo in the outlined arch, decoration type, title (linking to the design's page), occasion tags, "I want one like this" (the custom-order form with this design). The title's link stretches over the whole card (a tap on the photo opens the design too), and the button sits above it, so there are still only two keyboard stops. Draws nothing for unpublished designs or non-public photos |
| `OccasionTags` | Occasion and "Mini" tags |
| `DesignGallery` | Client: decoration and occasion filters, "Mini cakes only", live count, empty state. The filter bar is sticky from 640px only |
| `WorkGallery` | Server entry point: keeps public designs, renders the cards, hands them to `DesignGallery` |

## Custom orders (`components/custom-order`, Phase 6)

| Component | Purpose |
|---|---|
| `ChosenDesign` | Server: the chosen gallery design beside the form (photo, title, decoration, "choose another", "no design"). Photo and title both open the design's page; the photo's link is out of the tab order and hidden from screen readers, since the title is the same link. Rendered by the page and handed to the form, which hides it if the design is no longer published |
| `CustomOrderForm` | Client: the inquiry form. Controlled fields with visible labels, hints and character counts tied to each control; posts to the server action (works without JavaScript); shows a focused error summary with links to the fields, or the prepared message as text with "Open WhatsApp". Says the message is not sent yet and that the shop confirms in the chat |

## Filters (`components/filters`) and shared (`components/shared`)

| Component | Purpose |
|---|---|
| `SearchField` | Rounded search box with a hidden label |
| `ChoiceChips` | Single-choice chips with radio-group semantics: one Tab stop, arrow keys (mirrored in Arabic), Home and End |
| `ToggleField` | Checkbox with label, 44px tall |
| `FilterPanel` | The bar holding the filters; optionally sticky from 640px, reserving its height as scroll padding so focused items are not hidden behind it |
| `ResultCount` | Count announced politely when it changes |
| `Breadcrumbs` | Ordered list ending on the current page |
| `EmptyState` | What happened and what to do next |
| `CardGrid` | Responsive card list (products: 2/4 columns; shelf: one row that scrolls sideways below 1100px, then 4 columns; designs: 2/3/4) |
| `CardGridSkeleton` | Loading placeholder for Suspense fallbacks |
| `HeroSlideshow` | The home page's photo slideshow (client), inside `HeroGate`: one slide at a time, a frosted card on the photo naming the cake and linking to it (photo colours), previous/next, a dot per slide and a pause button; no autoplay with reduced motion; holds under pointer or focus and stops once moved by hand; hidden slides are inert |
| `HeroGate` | The gate under the header on the home page: a beam on two Ionic columns (scroll capitals, sunk panel, base) and an arch (`GATE_ARCH`) shared with the photo. Thin `gate` lines, decoration only (aria-hidden) |
| `CtaBand` | Dark band linking to the next step |

## Data exposure checks

Pending images, unpublished designs, inactive products and internal fields must never reach the browser (decisions 0006, 0010). What guards this today:

- `components/client-props.test.tsx`: the exact props passed to the two client components (`CatalogBrowser`, `DesignGallery`), with fixtures that include hidden records and with the real content. Only the filter fields (`id`, `categoryId`, `availability`, `searchText`; `id`, `decoration`, `occasionIds`, `isMini`) and category or occasion names may cross; the cards are server-rendered elements.
- `components/exposure.test.tsx`: the rendered output of the real content has no private paths and none of the unpublished designs.
- `pnpm test:routes`: browser bundles contain no zod, schemas or `DATA_SOURCE`; the image optimizer and the static file server refuse private files, including traversal and malformed paths.
- `pnpm test:routes` (Phase 5): every storefront page in both languages (home, shop, each category, each product) is fetched from the production build. The HTML and the decoded React Server Components payload (`self.__next_f`) are searched for private paths, internal field names (`isPublished`, `isActive`, `sourceAssetId`, `prepLeadHours`, …), the slugs and titles of every unpublished design, facet fields outside the lists above, and image URLs (`src`, `srcset`, preload hints) outside `/images/`. A self-test plants leaks in a fake page first, so a passing scan means something. Malformed paths (wrong case, extra segments, encoded traversal, script in the path, null byte) must answer 404 without reflecting markup, and every page, 404 and the root redirect must carry the security headers.
- `lib/storefront.test.ts`: the page loaders never return inactive products, unpublished designs or pending photos, both with a correct repository and with a deliberately faulty one that returns every stored record unfiltered.
- Phase 6: `client-props.test.tsx` checks that `CustomOrderForm` receives the design as its slug only, with plain option lists, and no design at all for an unpublished reference. `lib/custom-order.test.ts` checks the server side with a faulty repository: unpublished, unknown and malformed references are dropped, the link is built from the store settings whatever is posted, and errors are sentences without validation internals. `pnpm test:routes` adds the gallery, every design page and the form page in both languages to the scan, tampered `?design=` values (unpublished, unknown, repeated, upper case, traversal, markup, URLs), 404s for unknown and unpublished designs, and posts to the form without JavaScript: valid, invalid, an unpublished design, markup and link characters, a tampered language, another site's `Origin`, and a body over the limit.

## Pages (`components/pages`, `app/[locale]`, Phase 5)

Each route is a thin server component: it loads data through a loader in `lib/storefront.ts` (repositories in, plain data out, visibility checked again, products reduced to their public photos) and renders a view from `components/pages`. Views only present: the product loader prepares the photos, the price to show and the lead time. Unknown categories and products, inactive products included, answer the localized "page not found": only the slugs listed by `generateStaticParams` exist (`dynamicParams = false`). Since Phase 7 every page renders per request, for the CSP nonce (decision 0014).

| Route | View | Contents |
|---|---|---|
| `/ar`, `/en` | `HomeView` | Hero (prototype cakes), four ready flavour cakes, shop-window band, four published designs, sugar paste or printed photo, category doors, visit details. Every photo opens a page: its product, design or section, and the shop-window photo opens our work |
| `/[locale]/shop` | `ShopView` | Every public product with search, section chips and "Ready only". No availability legend (removed 2026-12-04; it stays on the FAQ page). Cards show no category line |
| `/[locale]/shop/[category]` | `CategoryView` | Breadcrumbs, description, WhatsApp question, section links; `flavour-wall` categories use the searchable grid, `menu-list` categories the availability menu |
| `/[locale]/products/[slug]` | `ProductView` | Breadcrumbs, photo or placeholder (several photos: `ProductPhotos`), category, availability, description, lead time (made-to-order items), one price box (no size, or a single size given by its servings or unit) or a size choice (`ProductOrder`: several sizes as radio options, unnamed sizes listed by the people they serve; the chosen size and its price are added to the WhatsApp message), price or "Price on request", WhatsApp and Instagram, a WhatsApp bar fixed to the bottom of small screens while the order button is out of view, related products |
| `/[locale]/our-work` | `GalleryView` | Phase 6. Breadcrumbs, the three kinds of decoration, every published design with decoration, occasion and "Mini" filters, empty state, custom-order band |
| `/[locale]/our-work/[slug]` | `DesignView` | Phase 6. Breadcrumbs, photo, title, decoration type, occasions, "I want one like this", up to four related designs (same decoration first, then a shared occasion). Built ahead for published designs only |
| `/[locale]/custom-order` | `CustomOrderView` | Phase 6. Rendered per request. What happens (a WhatsApp message, no payment), the chosen design from `?design=` (re-checked as published), the inquiry form (decision 0013) |
| `/[locale]/faq` | `FaqView` | Phase 7 review. How ordering works (4 steps from confirmed facts), the availability labels, and the FAQ questions whose answers are stored in the content, as native disclosure elements. Unanswered questions are left out (`loadFaqPage`); since 2026-12-06 every question in the content is answered |
| `/[locale]/contact` | `ContactView` | Phase 7 review. WhatsApp, phone, Instagram and Facebook (Messenger once its link is known), address with a Google Maps link, opening hours, delivery available. Verified store settings only; delivery areas and fees are not stated |
| `/[locale]/about` | `AboutView` | 2026-12-05. Confirmed facts only: what the shop is and where, the sections with their own descriptions, custom orders and the gallery, how ordering works, the visit details and the shop photo. No history or claims. Its intro is the store settings' `aboutIntro` (2026-12-06), which the owner edits in the dashboard to tell the shop's story |

Content decisions, made from the data only (decision 0005):

- Featured products: no "featured" flag exists, so the home page shows the first ready flavour cakes with a photo, in the shop's order, leaving out the two hero cakes (as the prototype does).
- Featured designs: the first published designs, in order.
- Lead time: shown for made-to-order items only, from the product's own value or the store default (24 hours, verified).
- Prices, servings and units come only from the owner's two menus of 2026-11-27 (`docs/content-gaps.md`, section 7). Cake sizes are serving counts with no size names; sweets are priced per kg, piece or cup. Products the menus don't price read "Price on request". Ingredients and storage are not recorded, so the prototype's accordions are left out.
- The WhatsApp order message is localized and carries the product name: "مرحبا لابورتا، بدي أطلب: {name}" / "Hello La Porta, I’d like to order: {name}".

Phase 6 content decisions, from the data only:

- Gallery search: not added. Design titles are short names, and the decoration, occasion and "Mini" filters already narrow sixteen designs to a few; search can be added with the shared Arabic-aware matcher if the gallery grows.
- The prototype's decoration comparison table is left out: its rows (notice needed, prices) are not confirmed.
- A design records no price, size or flavour, so its page states none; the custom-order form asks for flavour as free text and offers no sizes.

Still left out: the prototype's occasion circles and "see all our work" links on the home page, the flavour page's "custom design" band and the shop's gallery banner. The About page (2026-12-05) uses confirmed facts only; its intro is editable in the dashboard settings, where the owner can write the shop's story (docs/content-gaps.md, section 2).

## Security headers

Since Phase 7 (decision 0014), every page response carries a Content Security Policy with a per-request nonce (`src/proxy.ts`, built in `src/lib/security/csp.ts`). Scripts and `<style>` elements run only with that nonce (`'strict-dynamic'`, no `'unsafe-inline'` and no `'unsafe-eval'` in production). The one framework exception is `style-src-attr 'unsafe-inline'`, for the inline style attributes of `next/image`. Pages therefore render per request. Built assets and public photos get a no-script policy from `next.config.ts`, and the image optimizer keeps its own sandbox policy.

`next.config.ts` also sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cross-Origin-Opener-Policy: same-origin` and a `Permissions-Policy` that turns off camera, microphone, location, payment, USB and topics. HSTS belongs to the HTTPS host. `docs/deployment.md` lists which layer sends what.

The image optimizer serves `/images/**` only, without query strings (`images.localPatterns`). A missing photo under `/images` and `/favicon.ico` (no icon yet) answer a plain-text 404 with `no-store` (`lib/plain-not-found.ts`), and the proxy covers every other path, `/api/…` included.

The custom-order server action (Phase 6) is accepted only from the site's own pages (Next.js compares `Origin` with `Host`), its request body is limited to 32 KB (`experimental.serverActions.bodySizeLimit`), and it stores and sends nothing.

## Routes

Links use the route plan in `lib/routes.ts` (blueprint section 8): `/shop`, `/shop/[category]`, `/products/[slug]`, `/our-work`, `/our-work/[slug]`, `/custom-order`, `/faq`, `/contact`. Phase 5 built the shop, category and product pages; Phase 6 the gallery, design and custom-order pages (`routes.customOrderFor(slug)` adds `?design=`); the Phase 7 review the FAQ and contact pages. `/about` was added on 2026-12-05 from confirmed facts. `pnpm test:routes` crawls every page reachable from `/ar` and `/en` and fails if any internal link does not answer 200.
