# 0014. Nonce-based Content Security Policy and per-request rendering

- **Status:** Proposed in Phase 7, 2026-11-26. Awaiting the owner's review.
- **Supersedes:** the partial CSP of Phase 5. Builds on 0008 and 0012.

## Decision

- Every page response carries a Content Security Policy with a nonce made for that request: 16 random bytes from Web Crypto, base64. `src/proxy.ts` sets the policy on the request (Next.js reads the nonce while rendering and adds it to every script it writes) and on the response (the browser enforces it). The policy is built in `src/lib/security/csp.ts`.
- Production policy: `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic'; style-src 'self' 'nonce-…'; style-src-attr 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; frame-src https://www.google.com/maps/embed; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`.
- Development adds `'unsafe-eval'` to `script-src` and `'unsafe-inline'` to `style-src`, as the Next.js 16.4.6 guide requires for React's error overlay. Production has neither.
- **One framework exception:** `style-src-attr 'unsafe-inline'`. `next/image` writes inline `style` attributes on its images (fill images are positioned that way), and blocking them would break the layout of every photo. It allows style attributes only: no script, and no `<style>` element.
- To carry a fresh nonce, every page renders per request (`await connection()` in `app/[locale]/layout.tsx`). Pages are no longer built ahead of time; unknown or unpublished slugs still answer 404. (Since decision 0017 the record pages use `dynamicParams = true`, so records added from the dashboard have a page at once; the page itself answers 404 for any slug it cannot find.)
- Files the proxy does not see get a no-script policy from `next.config.ts` (`/_next/static`, `/images`, the site icons and the web manifest of decision 0022); the image optimizer keeps Next.js's own sandbox policy. Every page, redirect and file response has exactly one policy. Two kinds of plain-text error that Next.js answers itself carry none: the image optimizer's error answers, which keep the other security headers, and a path with broken percent-encoding (docs/deployment.md, section 5).
- `Strict-Transport-Security` is set by the HTTPS host, not by the app (docs/deployment.md).

## Why

- The Phase 5 policy restricted framing, plugins, base URLs and form targets, but not scripts. A nonce policy means an injected `<script>`, inline event handler, `javascript:` link or `<style>` element does not run. This was tested in a browser against production responses.
- Nonces are the method the Next.js 16.4.6 guide documents for strict policies. Its alternative, Subresource Integrity, is experimental and does not cover inline scripts.
- The cost is acceptable for this site. Locally, the median response grew from 7–9 ms to 18–28 ms per page, and pages can no longer be cached at a CDN. The content is small and rendered from local data.

## Consequences

- The host must run `next start` (a Node.js server). A static export or CDN-only hosting is ruled out.
- The CDN must not cache page HTML, and must not add its own CSP.
- Pages are `Cache-Control: no-store`. Some browsers then leave them out of the back/forward cache, so going back may reload the page from the server.
- The proxy covers every path outside `/_next`, `/images`, the site icons, the web manifest and `/api/revalidate`, other `/api/…` paths included. `/api/revalidate` is the dashboard's refresh call (decision 0017): it is left out so it gets no locale prefix, and `next.config.ts` gives it the no-script file policy. A missing photo under `/images` gets a plain-text 404 (and so did `/favicon.ico` until the site had an icon, decision 0022), because the no-script file policy there would leave Next.js's script-drawn 404 page blank.
- `'strict-dynamic'` trusts scripts that the site's own scripts create; it does not protect against code that is already running. Parser-inserted scripts without the nonce are blocked.
- A third-party script or embed (analytics, maps, chat widgets) needs this policy updated on purpose. The one embed is the shop's Google map on the contact page (decision 0015, 2026-11-28): `frame-src` allows Google Maps' embed address only (it was `'none'`). No third-party script runs in the site's own pages.
- No violation reports are collected until a reporting endpoint is chosen (docs/deployment.md, section 6).
