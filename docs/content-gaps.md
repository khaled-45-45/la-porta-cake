# Content gaps and image review

- **Last updated:** 2026-12-06: the owner enters the missing prices, sizes and servings in the dashboard, and asked for the other text gaps to be filled without new facts (section 8). Earlier: 2026-11-27, the Turkish cake, photos for it and for petit four (section 4), and two menus with prices (section 7). Phase 2 migration: 2026-11-24.
- **Source:** the La Porta Cake prototype on the Claude Design canvas, information confirmed by the owner in conversation, and the owner's two menus (section 7).
- **Rule:** nothing in this file is invented. Items marked unconfirmed stay `null` or unpublished until the owner confirms them.

## 1. Verified business information (keep exactly)

| Item | Value | Source |
|---|---|---|
| Phone and WhatsApp | 0788890049 (international: +962 78 889 0049) | Owner |
| WhatsApp link | `https://wa.me/962788890049` | Owner |
| Instagram | `@laportacake`, `https://www.instagram.com/laportacake/` | Owner |
| Facebook | `https://www.facebook.com/share/19r78WtxnX/` | Owner |
| Address | التطوير الحضري، الرصيفة، الزرقاء، الأردن / Al-Tatweer Al-Hadari, Russeifa, Zarqa, Jordan | Owner |
| Google Maps | `https://maps.app.goo.gl/MRRZ49LmJsrivkUa6` | Owner |
| Opening hours | 11:00 to 23:00 | Owner |
| Delivery | Available | Owner |
| Minimum lead time | At least one day before | Owner |
| TikTok | Not used (not available in Jordan) | Owner |
| Online payment | None. Orders are confirmed in chat. | Owner |
| Flavour cakes | Ready in the shop, fixed price. Since 2026-11-27 the category is named «قوالب جاهزة» (shown in English as "Ready-made cakes"); its id and address stay `flavour-cakes` | Owner |
| Prices, servings and units | 23 products: 22 from the two menus, and the caramel cake (section 7) | Owner's menus; the caramel cake's price in chat (2026-11-28) |
| Sugar-paste and printed-photo cakes | Made to order from a customer photo ("I want one like this") | Owner |
| Mini cakes | Made to order | Owner |
| Revani, Despacito | New items, usually ready in the shop | Owner |
| Petit four | Always available | Owner |
| Turkish cake (كيكة تركية) | New item in Sweets, ready in the shop (added 2026-11-27) | Owner |
| Cheesecake, mousse cake, muffins | Made to order only | Owner |
| Maamoul | Seasonal | Owner |
| Dessert trays | Removed from the site | Owner |

## 2. Unconfirmed information

| Item | Current handling | Needed from the owner |
|---|---|---|
| Prices for the 7 products still without one, and for designs | `null`, shows "السعر عند الطلب / Price on request" and the product's WhatsApp button | The owner enters them in the dashboard (2026-12-06) |
| Sizes and servings for those 7, and for the caramel cake | `null` | The owner enters them in the dashboard (2026-12-06) |
| Preparation time per product | Store default of one day | Lead time per product, if different |
| Opening days | Shown as every day | Confirm Friday and holiday hours |
| Delivery areas and fees | Not shown | Areas and fees |
| Messenger link | Hidden: Messenger appears in the footer and on the contact page only once a link is entered in the dashboard settings («رابط ماسنجر») | Nothing needed; the owner can add an `m.me` link any time |
| Shop story (About page) | The About page's intro is the setting `aboutIntro`, filled with confirmed facts only, editable in the dashboard settings («صفحة من نحن») since 2026-12-06 | Nothing needed; the owner can write the story there any time |
| Ingredients and allergens | FAQ answer sends the customer to WhatsApp to ask about the item's ingredients (section 8); no allergen claims | Per product, or a general note, if the owner wants one |
| Payment methods | FAQ answer: the payment method is agreed in the WhatsApp chat (section 8); no method named | Cash, CliQ, deposit, or other, if the owner wants them listed |
| Change and cancellation policy | FAQ answer sends the customer to WhatsApp to ask (section 8); no deadline or fee stated | Policy and deadline, if the owner wants one stated |
| Maamoul season | Placeholder | When it is available |
| Brand logo file | Not available; the prototype uses an arch mark and a text wordmark | Original logo file (vector or high-resolution PNG) |
| Flavour cake names | Inferred from photos; the menus match 5 of the 12, and the owner named 3 more as menu cakes (section 7) | Confirm berry cake, strawberry and Oreo, and chocolate and cream, and whether the other site names should become the menu names |
| Despacito photo | Assumed to be the chocolate dessert in a foil tray | Confirm |
| Red velvet and chocolate slices | Assumed "ready" | Confirm availability |
| Number and letter cakes | Assumed made to order (gallery) | Confirm |

## 3. Image review: the 48 prototype assets (Track A)

`#` is the order in which the owner sent the photos. Asset ids are the canvas asset store ids.

**Status meanings:**
- **OK:** no issue found under the photo policy.
- **Review:** publishable only after the owner confirms the listed point.
- **Hold:** not published unless rights or consent are confirmed.

### Shop photos (2)

| # | Asset id | Use | Status | Note |
|---|---|---|---|---|
| 81 | 58fcdfec8f13ade0391f1968b8bc1875 | Large strawberry wedding cake in the shop window | OK | Shop interior; no people visible |
| 62 | 1714e905a3324a19b3e07dd00f4cd613 | Same cake, angled view (About page) | OK | Shop interior; no people visible |

### Product photos (16)

| # | Asset id | Product (name unconfirmed) | Status | Note |
|---|---|---|---|---|
| 83 | 56d678319f6f1dfb010beba51550f1ad | KitKat cake | OK | |
| 87 | 51f86d6e09da5d435e97bf3917b0b592 | Lotus cake | OK | |
| 84 | 717712e804eb5cad47be1b29131b5d03 | Strawberry red velvet; since 2026-11-28 Royal strawberry cake | OK | |
| 52 | 45b64b419894010cdc813c32d5a96770 | Fruit cake | OK | |
| 5 | 76a2e14c6deb4343e5ce57c3bd0767c1 | Oreo cake | OK | |
| 15 | bc27287fd2eab523cf5c452ed83b0dee | Caramel cake | OK | |
| 36 | 4dbb9c40472beb84eddb8aaf25425b47 | Berry cake | OK | |
| 2 | cd90b24fd3c98d228bf3378ec8a081ab | Chocolate cake | OK | |
| 3 | 25db158a50252b3ec921eaf1842760f2 | Chocolate and nuts; since 2026-11-28 Chocolate with Snickers | OK | |
| 12 | 4da68e5b4ab836d8f176f86d989e7eb0 | Strawberry and Oreo | OK | |
| 39 | 6144108409fee83996bf03f01510f2e4 | Chocolate and strawberry; since 2026-11-28 Chocolate with Nutella | OK | |
| 13 | 72d6fe8d97fa57b3b93ba60fc646b31f | Chocolate and cream | OK | |
| 74 | 6e0b517fa3cedd16c24b46b541eb9d24 | Red velvet slices | OK | |
| 78 | 28710a680fecffa4f84b688aef3648cd | Chocolate slices | OK | |
| 86 | 6b037347b8bb6abbc391a71692cdea92 | Despacito | Review | Confirm this photo shows Despacito |
| 88 | b0c3994f41af4fb9ce3755cf91079ccb | Orange revani | OK | |

### Gallery design photos (30)

| # | Asset id | Design | Decoration | Status | Note |
|---|---|---|---|---|---|
| 82 | eeceeea95ef1c6922b2e59968896750f | Class of 2026 graduation | Sugar | OK | |
| 7 | 08c5e8ad7bb74abb6ebd65e1c781bcf8 | Graduation with white flowers | Sugar | OK | |
| 6 | cee310f711ede473bbbe2a3c16e4835a | Pink graduation | Sugar | OK | |
| 24 | 385fdd6a61f2fd95058a40effaa7bdbf | Space cake | Sugar | Review | Background looks AI-edited; confirm it still shows the real cake. La Porta watermark is acceptable. |
| 37 | 15c66a3f632fbc439ff334bac21fb7c9 | Two-tier mermaid | Sugar | OK | |
| 54 | ca4b3e5d25a0bc2c5183a0e82cc8a51d | Panda | Sugar | OK | |
| 67 | 881392e131c9e097f62c1a5eecd148e4 | Heart with sugar roses | Sugar | OK | |
| 68 | 8a518ad1738f3e6e773c0079df66009a | Storybook | Sugar | Review | Contains handwritten Arabic text with a personal dedication; confirm it may be shown |
| 69 | ea3cc0b089859c9825015b6186086424 | Number 1 with sweets | Sugar | Review | Customer's name visible on the cake; decorated with branded chocolate bars (KitKat) |
| 90 | c697ead6b78ba533fa83ce456055d01e | Smiling strawberries | Sugar | Review | Customer's name visible on the cake |
| 73 | d2d1c2f218e091aec9c53f923baf3b33 | Bye Bye Single Life | Sugar | OK | |
| 21 | 080b7f8f16595f093f132fb27a8de904 | Boy or Girl | Sugar | OK | |
| 41 | 13f59bc736bf356d2e4d7d36befedf5f | Gym cake | Sugar | Review | Shows third-party sports brand logos; customer's name visible |
| 53 | 9f26b14f199b167fd4c331d3ba4ca939 | Pink cake with ribbons | Cream | OK | |
| 55 | 14de649621e447c42d91c59ae116c324 | Calendar with yellow flowers | Cream | Review | The ribbon text may include a personal name |
| 57 | 355d32092dcc89c02750e7e559409797 | Husband and Dad | Cream | OK | |
| 59 | a2232f06551505ea355969974914746c | White cake with a name | Cream | Review | Customer's name visible on the cake |
| 91 | 00182af07594bb134042c4bb34a5c366 | Red gypsophila | Cream | Review | Customer's name visible on the cake |
| 50 | 89c2046cdd163c664043416dee538051 | Mini cake with hearts | Cream | OK | |
| 34 | 459babae8fd523b627448033f49fa610 | Mini cake with gypsophila | Cream | OK | |
| 76 | 25f3277dbf95392c27df23d9f65b1212 | Number cake with fruit | Cream | OK | |
| 77 | f5b412f08a8aa09a143b87df8c3e52fb | Letter cake with strawberries | Cream | Review | Personal handwritten message visible |
| 45 | 6de96ff6ecef8089e882c850f66c4489 | Pink cake with Arabic writing | Cream | OK | |
| 89 | 593c9076d78916747a42d0c094c4faf5 | Butterfly cake | Print | OK | |
| 61 | d24c46c0639583df231d44767c7e0cc4 | Printed calendar | Print | OK | |
| 49 | 55b1d925024bf8567a05c650aa446238 | For grandpa | Print | Review | AI-generated illustration printed as the topper (accurate to the product); personal names in the messages |
| 79 | e63fb37f542a94663a814b0f28c57961 | First birthday | Print | Review | Customer's name visible; illustration source unknown |
| 9 | 4c8a3bd83bbdd96d8d315b52df78aa81 | Taekwondo | Print | Review | Customer's name visible; check the printed image's source |
| 51 | 5edc6f8cba36645f67edb1f90a4cd841 | Batman | Print | **Hold** | Copyrighted character; publish only if rights are confirmed |
| 60 | 951026b5767956c91e04a3fed8e26969 | Sonic | Print | **Hold** | Copyrighted character; publish only if rights are confirmed |

**Summary:** 48 assets: 33 OK, 13 Review, 2 Hold. No identifiable customer faces are among the 48. Customer names written on cakes are listed for the owner to decide; the policy covers identifiable customers, so names are flagged for a decision rather than excluded.

## 4. Products without photos (Track B)

| Product | Handling |
|---|---|
| Cheesecake | Intentional placeholder |
| Mousse cake | Intentional placeholder |
| Muffins | Intentional placeholder |
| Maamoul | Intentional placeholder |
| The 8 products added from the menus (section 7) | Intentional placeholder; the menus have no usable product photos |

No other product's photo is reused for these items.

### Photos the owner sent after the prototype

| Date | Product | File | Note |
|---|---|---|---|
| 2026-11-27 | Petit four | `/images/products/petit-four.jpg` (675×1200) | Several kinds on one tray; no people, names or watermarks |
| 2026-11-27 | Turkish cake | `/images/products/turkish-cake.jpg` (900×1200) | Cut tray cake; no people, names or watermarks |

The owner sent them in conversation and asked for them to be published, so they are approved. They are not prototype assets: `sourceAssetId` is `null`, and a test checks that these two are the only such photos. They were resized to 1200 px high and saved as JPEG in sRGB; the originals had no location or camera data. Their descriptions and prices come from the sweets menu (section 7).

## 5. Assets that cannot be exported or are not available

| Item | Status |
|---|---|
| Canvas runtime and `.dc.html` interaction logic | Not exportable; rewritten as React components |
| Brand logo file | Not available (see section 2) |
| Full-resolution originals of the 48 images | Not matched to the files in `D:\Pictures\Cake Photos`; the 1200 px versions are used for V1 |
| HEIC (41) and DNG (24) originals in `D:\Pictures\Cake Photos` | Not converted; no converter for these formats is installed |
| Videos (6 MP4) | Not used in V1 |
| Instagram prefilled message | Not possible (platform limitation); the copy-summary button remains |
| Embedded map | On the contact page since 2026-11-28, from the embed code the owner sent (decision 0015). Its labels are in Arabic on the English page too |

## 6. Phase 2 migration results

### Track A export

| Result | Count |
|---|---|
| Assets exported from the prototype asset store | 48 of 48 |
| Export failures | 0 |
| Valid JPEG files (checked with ffprobe) | 48 of 48 |
| Approved, in `apps/storefront/public/images/` (served by the website) | 33 (2 site, 15 products, 16 designs) |
| Pending, in `private-assets/review/` (not served) | 15 (1 product, 14 designs; 13 Review, 2 Hold) |
| Accounted for | 48 of 48, each exactly once |

Each image keeps its prototype asset id. Pending images live outside anything the website serves, and their files are kept out of Git (decision 0010); only `private-assets/review/manifest.json` is tracked. The manifest records for each one: asset id, local file path, SHA-256 checksum, size, alt text in both languages, the product or design it belongs to, its level (Review or Hold) and the reasons, without customer names. `pnpm verify:review-assets` checks the local files. See `private-assets/README.md` for how to approve an image.

- The 14 designs with pending photos have `isPublished: false` and point only to their private file.
- **Despacito** stays listed but shows the placeholder (`images: []`) until its photo is approved. Its photo is in `private-assets/review/products/despacito.jpg`.
- Tests fail if a pending image appears in the public folder or in published content, if an approved image is outside it, or if any of the 48 assets is missing.

### Track B

The 5 products in section 4 have `images: []` and will use the placeholder component. No other photo is assigned to them; a test enforces this. Together with Despacito, 6 products currently show the placeholder. (Since 2026-11-27, petit four has the owner's photo, so 5 products show it: Despacito and the 4 in section 4.)

### Content decisions made during migration

| Item | Handling |
|---|---|
| Sizes and options (Small / Medium / Large / Two tiers in the prototype) | Not migrated. They were prototype placeholders, not confirmed options. All products have `variants: []`. |
| Flavour cakes description | "Fixed price for each size" shortened to "fixed price", since sizes are unconfirmed |
| Maamoul | Availability `seasonal` (the prototype showed "unavailable" plus "(seasonal)" in the name) |
| FAQ, reference photo answer | Arabic now lists Messenger too, matching the English |
| FAQ answers that were only placeholders | Stored as unanswered (`null`): cancellation policy, allergies, payment methods. Answered on 2026-12-06 by sending the customer to WhatsApp (section 8) |
| FAQ delivery answer | Kept "delivery is available"; the "xx" for areas and fees removed |
| FAQ seasonal answer | The bracketed placeholder removed; "we announce them on Instagram" kept |

### Text written in the prototype, not confirmed by the owner

These were written during the prototype from the photos or as general wording. They are kept, but need the owner's confirmation:

- Product descriptions: KitKat cake, red velvet slices, chocolate slices (written from the photos).
- FAQ "Can I order for the same day?": "Usually yes for items marked Ready."
- FAQ "Is Ready guaranteed?": availability is updated by hand during the day.
- FAQ "When do seasonal desserts come out?": "We announce them on Instagram."
- All 30 design titles (descriptive names written for the gallery).

## 7. Price sources: the owner's menus (2026-11-27)

The owner sent two menus as PDFs. Every price, serving count and unit on the site comes from them, except the caramel cake's price, which the owner gave in chat; each size records its source in `source`. Prices are in Jordanian dinars (JOD), as printed. The PDFs are not in Git; they stay on the owner's computer.

| Menu | File | Size | SHA-256 |
|---|---|---|---|
| Cake templates «منيو قوالب الكيك المميز» (1 page) | `D:\Downloads\منيو قوالب الكيك المميز (1).pdf` | 14,172,111 bytes | `7f8ffe1fd2695416703a1613eb19e0a09591af0cdab999c33a6f2f042269339b` |
| Sweets «قائمة الحلويات الفاخرة» (2 pages) | `D:\Downloads\قائمة الحلويات الفاخرة (10).pdf` | 9,990,651 bytes | `6829c05a337894b5f7a763178bdbf4655296e5701a735b9ab1487facc1b1c02b` |

The text was read from the PDFs themselves (it is stored in reverse order and was put back in reading order), and every row was compared with the owner's list in conversation; they agree.

### Cake templates (category «قوالب جاهزة»; sizes are serving counts)

| Menu row | Servings: price | Product on the site |
|---|---|---|
| شوكولاتة بالنوتيلا | 12: 9 | `chocolate-and-strawberry` (existing, ready; the owner's match, 2026-11-28) |
| شوكولاتة بالسنيكرز | 12: 10 | `chocolate-and-nuts` (existing, ready; the owner's match, 2026-11-28) |
| شوكولاتة شوكليت شيب | 12: 9; 10: 7 | `chocolate-chip` (new, preorder), two sizes |
| قالب الكتكات | 12: 10 | `kitkat-cake` (existing, ready) |
| الفانيلا باللوتس | 12: 10 | `lotus-cake` (existing, ready) |
| قالب السوس | 12: 9 | `sous-cake` (new, preorder). The owner confirmed this exact name; the English shows it as "Al-Sous cake", not translated |
| قالب الفواكه | 12: 9 | `fruit-cake` (existing, ready) |
| قالب الفراولة الملكي | 12: 9 | `strawberry-red-velvet` (existing, ready; the owner's match, 2026-11-28). The menu prints this row twice, identically: one product |
| قالب التشيز كيك | 12: 15 | `cheesecake` (existing, still preorder), moved from Sweets to this category |
| قالب الأوريو / قالب أوريو | 10: 7; 8: 6 | `oreo-cake` (existing, ready), two sizes |
| فانيلا بالفراولة / قالب فانيلا بالفراولة | 10: 7; 8: 6 | `vanilla-strawberry` (new, preorder), two sizes |
| قالب شوكولاتة | 8: 6 | `chocolate-cake` (existing, ready) |

### Sweets (price per unit)

| Menu row | Price | Product on the site |
|---|---|---|
| قطايف طازجة | 1.40 per kg | `fresh-qatayef` (new, ready) |
| تشكيلة بيتي فور | 7.00 per kg | `petit-four` (existing, ready) |
| كيكة تركية (تريليتشا) | 5.00 per kg | `turkish-cake` (existing, ready); name updated to the menu's |
| ديسباسيتو كيك | 1.50 per piece | `despacito` (existing, ready) |
| ريفاني كيك | 1.50 per piece | `orange-revani` (existing, ready) |
| كاسات تشيز كيك / موس | 1.50 per cup | `cheesecake-mousse-cups` (new, ready) |
| تشيز كيك توت أزرق | 1.25 per piece | `blueberry-cheesecake` (new, ready) |
| كيكة ريد فيلڤت | 1.25 per piece | `red-velvet-slices` (existing, ready) |
| موس كيك فانيلا | 1.25 per piece | `vanilla-mousse-cake` (new, ready) |
| موس كيك شوكولاتة | 1.25 per piece | `chocolate-mousse-cake` (new, ready) |
| معمول بالفستق الحلبي، بالجوز، بالتمر | — | Not added (seasonal, by the owner's instruction). The existing `maamoul` item is unchanged |

### How the menus were applied

- Existing products were updated, not duplicated, where the menu names the same item. Their names, photos, availability and order are kept. The Turkish cake takes the menu's full name.
- The new products are listed after the existing ones (sort 24 to 32), so no existing item moves. The seasonal `maamoul` keeps its exact record, including sort 21.

### The owner's answers in chat (2026-11-28)

- **Three menu cakes are the shop's own photographed cakes:** strawberry red velvet is قالب الفراولة الملكي, chocolate and nuts is شوكولاتة بالسنيكرز, and chocolate and strawberry is the Nutella cake at 9 JOD (شوكولاتة بالنوتيلا). Each pair is now one product. The photographed product keeps its address (`slug`), photo, place in the list and "ready". It takes the menu's name, description and price, and its photo's alt text takes the new name. The menu copies (`royal-strawberry`, `chocolate-snickers`, `chocolate-nutella`, sort 22, 23 and 26) are removed.
- **Caramel cake: 6 JOD.** Recorded for the whole cake with source "Owner, confirmed in chat 2026-11-28". The owner did not say how many it serves, so no serving count is shown.
- Their old addresses stay, so `/products/chocolate-and-strawberry` now shows the Nutella cake. The site is not public yet, so no redirect is needed.
- Descriptions: an empty description takes the menu's own text, word for word, translated into English. Existing descriptions are kept: the KitKat cake and red velvet slices keep their prototype text, and the orange revani its owner-confirmed one.
- Chocolate chip and vanilla strawberry have no description: the menu describes each of their two sizes differently, and no single text from the menu fits the product. The owner can choose one.
- No size names were invented: a size is its serving count ("serves 12"), and a sweet's price is per kg, piece or cup.

### Still open for the owner

- **Possible matches the menus do not name exactly.** Their photos look like these menu items, but the site's names were inferred from photos. Confirm and the two can be merged, which would give the menu item its photo:
  - Berry cake (purple coating with sweets): قالب السوس?
  - Chocolate and cream (chocolate shavings): شوكولاتة شوكليت شيب?
  - Strawberry and Oreo (red coating, Oreo): فانيلا بالفراولة?
  - Chocolate slices: موس كيك شوكولاتة?
  - Mousse cake (made to order): the same as the two mousse cakes per piece?
- **Still "Price on request" (7):** berry cake, strawberry and Oreo, chocolate and cream, chocolate slices, mousse cake, muffins, maamoul.
- **Ready-made cakes copy (reworded 2026-11-27):** the category description, its home-page note and the home featured lede said every cake is in the shop every day, but the new templates are made to order. They now say some cakes are in the shop and some are made to order; the featured lede says the cakes it shows are in the shop and others are made to order. The home intro under the headline now says some flavour cakes are in the shop every day and others are on preorder (the badge word «طلب مسبق» / "Preorder"). Availability itself is unchanged. The owner may want different wording. `content.test.ts` and `scripts/check-routes.mjs` check that copy which says a category is in the shop also names what is made to order, whenever the category has both.
- **Menu names vs site names:** قالب الكتكات / كيكة كيت كات, الفانيلا باللوتس / كيكة لوتس, قالب الفواكه / كيكة الفواكه, قالب الأوريو / كيكة أوريو, قالب شوكولاتة / كيكة شوكولاتة, قالب التشيز كيك / تشيز كيك, تشكيلة بيتي فور / بيتي فور, ديسباسيتو كيك / ديسباسيتو, ريفاني كيك / ريفاني بالبرتقال, كيكة ريد فيلڤت / قطع ريد فيلفيت. The site names are kept until the owner chooses.
- **Photos** for the 8 new products.

## 8. Gaps filled without new facts (2026-12-06)

The owner said the remaining text gaps are "not important" and asked for them to be filled without waiting ("الباقي حطهم من عندك"). Prices, sizes and servings are entered by the owner in the dashboard, so they stay `null` here. Decision 0005 still holds: no policy, deadline, fee, payment method, ingredient or history is invented (see its 2026-12-06 amendment). Everything below can be changed in the dashboard.

| Gap | What the site shows now | Where to change it |
|---|---|---|
| «بقدر ألغي أو أعدّل الطلب؟» | «راسلنا على واتساب بأقرب وقت، ومنحكيلك شو ممكن نعمل بطلبك.» / "Message us on WhatsApp as soon as you can, and we’ll tell you what we can do with your order." | Dashboard, الأسئلة الشائعة |
| «بتعملوا كيك لحساسية معينة؟» | «احكيلنا عن الحساسية على واتساب قبل ما تطلب، ومنجاوبك عن مكونات الصنف اللي بدك إياه.» / "Tell us about the allergy on WhatsApp before you order, and we’ll answer about the ingredients of the item you want." | Dashboard, الأسئلة الشائعة |
| «كيف بدفع؟» | «بنتفق معك على طريقة الدفع بمحادثة واتساب لما نأكد الطلب.» / "We agree on how you pay in the WhatsApp chat when we confirm your order." | Dashboard, الأسئلة الشائعة |
| «كيف أرسل الصورة المرجعية؟» (was hidden: it named Instagram and Messenger, but the order form opens WhatsApp only, decision 0013) | «بعد ما تنفتح محادثة واتساب من نموذج الطلب، ابعت الصورة بنفس المحادثة.» / "Once the WhatsApp chat opens from the order form, send the photo in the same chat." The site no longer hides this question in code, so what the dashboard holds is what shows | Dashboard, الأسئلة الشائعة |
| About page intro | The text the page already showed (what the shop is and where, ready and made-to-order items), moved from the site's built-in text to the store settings (`aboutIntro`) | Dashboard, الإعدادات, صفحة «من نحن» |
| Messenger link | Hidden (no link) | Dashboard, الإعدادات, رابط ماسنجر |
| Products without a price | "السعر عند الطلب / Price on request", with the note that the price is given on WhatsApp, and the WhatsApp order button | Dashboard, المنتجات |

**Existing databases:** migration `0002_about_intro_and_faq_answers` (run `pnpm db:migrate`) adds the About intro to the settings and fills the three answers only where they are still empty, and replaces the reference-photo answer only where it still has the old text. Answers already written in the dashboard, and prices, are kept. Re-seeding is not needed, and would replace prices entered in the dashboard.
