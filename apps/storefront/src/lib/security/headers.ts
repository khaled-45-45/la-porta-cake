/**
 * Security headers for every response (decision 0014; `scripts/check-routes.mjs` checks
 * them on pages, redirects, 404s, Server Action responses, images and files). Sent by
 * next.config.ts; on Cloudflare (decision 0025) also by worker.ts for the answers that do
 * not pass through Next.js's header rules (the proxy's redirects, the image optimizer),
 * and for built files and public photos through .open-next/assets/_headers.
 *
 * The Content-Security-Policy is not in this list: pages get a per-request policy with a
 * nonce from `src/proxy.ts`. Responses the proxy does not see (built assets, public
 * photos, the site icons and web manifest, /robots.txt, /sitemap.xml, /api/revalidate)
 * get the no-script file policy from next.config.ts; the image optimizer sends its own
 * sandbox policy. So every page, redirect and file response carries exactly one policy. Only two kinds of
 * plain-text error carry none: the image optimizer's error answers (they keep these
 * headers) and a path with broken percent-encoding, which Next.js rejects before any of
 * this runs (docs/deployment.md, section 5).
 *
 * Strict-Transport-Security is not sent here: it belongs to the HTTPS host and is
 * configured there once HTTPS is confirmed (docs/deployment.md).
 */
export const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  },
  // No other site's window may keep a reference to ours (WhatsApp links open as usual).
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];
