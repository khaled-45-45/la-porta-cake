# 0005. No invented business data; "Price on request"

- **Status:** Approved by the owner, 2026-11-24 (decision D7 and corrections 5 and 6)
- **Supersedes:** none

## Decision

- Prices, serving sizes, product options, preparation times, delivery areas and fees, and policies are **never invented or estimated**. Unknown values are stored as `null`.
- A product without a confirmed price shows:
  - Arabic: **السعر عند الطلب**
  - English: **Price on request**
- Structured data for search engines omits the price while it is `null`.
- All verified business information from the prototype is preserved exactly. Anything unconfirmed is listed in `docs/content-gaps.md`.
- Arabic and English content must stay consistent: every text field exists in both languages with the same meaning.

## Consequences

- Content tests fail when a price, serving size or option has a value without a recorded source, or when a text field is missing in either language.
- Product pages remain correct before the owner supplies prices.

## Amendment, 2026-12-06

The owner asked for the remaining text gaps to be filled without waiting ("fill them yourself"), and enters prices in the dashboard. Policies are still never invented, so:

- An FAQ question whose policy the owner has not given (changes and cancellation, allergies, payment methods) is answered by sending the customer to WhatsApp to ask. The answer states no deadline, fee, method or promise.
- The About page's intro is a store setting (`aboutIntro`) the owner edits in the dashboard. Until the owner writes the shop's story there, it holds confirmed facts only.
- The Messenger link stays hidden until the owner enters it in the dashboard.
- These answers are editable in the dashboard; whatever the owner writes there replaces them.
