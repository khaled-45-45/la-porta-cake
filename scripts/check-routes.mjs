// Checks the routing rules of the production build (decision 0012) against a real server.
// Run after `pnpm build`: `pnpm test:routes`. It starts `next start`, requests each route,
// checks status codes, redirects, <html lang/dir>, localized "not found" pages and the
// language switcher links, then stops the server. Exits with code 1 on any failure.
//
// With ROUTES_SERVER=cloudflare it checks the Cloudflare Workers build instead (decision
// 0025): run `pnpm --filter @la-porta/storefront build:cloudflare` first; the Worker then
// runs locally in Cloudflare's runtime (workerd) with the settings of wrangler.jsonc, so it
// reads the database from `pnpm db:dev`.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { request } from 'node:http';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const app = join(root, 'apps/storefront');
const PORT = 3107;
const ON_CLOUDFLARE = process.env.ROUTES_SERVER === 'cloudflare';
const BASE = `http://127.0.0.1:${PORT}`;

const messages = {
  ar: JSON.parse(readFileSync(join(app, 'messages/ar.json'), 'utf8')),
  en: JSON.parse(readFileSync(join(app, 'messages/en.json'), 'utf8')),
};

const failures = [];
let passed = 0;

function check(ok, label) {
  if (ok) {
    passed += 1;
    console.log(`  ok    ${label}`);
  } else {
    failures.push(label);
    console.log(`  FAIL  ${label}`);
  }
}

async function get(path) {
  const res = await fetch(BASE + path, { redirect: 'manual' });
  const body = await res.text();
  return { status: res.status, headers: res.headers, body };
}

/**
 * A GET sent exactly as written (no URL tidying), returning the raw body bytes. `headers`
 * may set the Host header, which fetch() does not allow.
 */
function rawGet(path, headers = {}) {
  return new Promise((resolvePromise, reject) => {
    const options = { host: '127.0.0.1', port: PORT, path, method: 'GET', headers };
    const req = request(options, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () =>
        resolvePromise({
          status: res.statusCode ?? 0,
          contentType: String(res.headers['content-type'] ?? ''),
          headers: res.headers,
          body: Buffer.concat(chunks),
        }),
      );
    });
    req.on('error', reject);
    req.end();
  });
}

function htmlTag(body) {
  return body.match(/<html\b[^>]*>/i)?.[0] ?? '';
}

function noCookie(res, path) {
  check(res.headers.get('set-cookie') === null, `${path} sets no cookie`);
}

function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

async function waitForServer(server) {
  const deadline = Date.now() + (ON_CLOUDFLARE ? 120_000 : 60_000);
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error('The server exited early');
    try {
      await fetch(`${BASE}/ar`, { redirect: 'manual' });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`Server did not answer on port ${PORT} within ${ON_CLOUDFLARE ? 120 : 60} s`);
}

function stop(server) {
  if (server.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      server.kill('SIGTERM');
    }
  }
}

// ---------------------------------------------------------------- storefront pages (Phase 5)

const content = (file) => JSON.parse(readFileSync(join(app, 'src/content', file), 'utf8'));
// Facet fields the shop and gallery filters may receive (docs/components.md).
const ALLOWED_FACET_KEYS = new Set([
  'id',
  'categoryId',
  'availability',
  'searchText',
  'decoration',
  'occasionIds',
  'isMini',
]);
// Internal field names and private markers that must never reach a page.
const FORBIDDEN_IN_PAGES = [
  'private-assets',
  'review/',
  'isPublished',
  'isActive',
  'sourceAssetId',
  'prepLeadHours',
  'defaultLeadHours',
  'onlinePayment',
  '"pending"',
  '"reasons"',
];

/** The React Server Components payload embedded in a page (self.__next_f), decoded. */
function flightPayload(html) {
  return [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)]
    .map((m) => JSON.parse(`"${m[1]}"`))
    .join('');
}

/** Everything a page exposes that it should not: returns a list of problems. */
function exposureProblems(html, unpublished) {
  const problems = [];
  const payload = flightPayload(html);
  if (payload.length === 0) problems.push('no RSC payload found to inspect');
  for (const marker of FORBIDDEN_IN_PAGES) {
    if (html.includes(marker) || payload.includes(marker)) problems.push(`contains ${marker}`);
  }
  for (const design of unpublished) {
    for (const text of [
      `/our-work/${design.slug}`,
      `"${design.slug}"`,
      design.title.ar,
      design.title.en,
    ]) {
      if (html.includes(text) || payload.includes(text))
        problems.push(`unpublished design ${design.slug}`);
    }
  }
  for (const match of payload.matchAll(/"facets":\{([^{}]*)\}/g)) {
    for (const key of match[1].matchAll(/"([A-Za-z]+)":/g)) {
      if (!ALLOWED_FACET_KEYS.has(key[1])) problems.push(`facet field ${key[1]}`);
    }
  }
  // Every image URL a browser could fetch: src, srcset/imageSrcSet candidates (images and
  // their preload hints).
  const urls = [
    ...[...html.matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/\s(?:srcset|srcSet|imageSrcSet|imagesrcset)="([^"]+)"/g)].flatMap((m) =>
      m[1].split(',').map((candidate) => candidate.trim().split(/\s+/)[0]),
    ),
  ];
  for (const url of urls) {
    const decoded = decodeURIComponent(url.replaceAll('&amp;', '&'));
    if (!/(^|url=)\/images\/(products|designs|site)\//.test(decoded))
      problems.push(`image ${decoded}`);
  }
  return [...new Set(problems)];
}

/** Security headers from next.config.ts that every page must carry; returns what is missing. */
const SECURITY_HEADERS = {
  'content-security-policy': "frame-ancestors 'none'",
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=()',
  'cross-origin-opener-policy': 'same-origin',
};

/** The only frame a page may show: the shop's Google map, on the contact page (decision 0015). */
const MAP_FRAME_SOURCE = 'https://www.google.com/maps/embed';
/** Error tracking (decision 0018): set when the build being checked was made with it. */
const MONITORING_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim() || undefined;
const MAP_PAGE = /^\/(ar|en)\/contact$/;

/**
 * Content Security Policy problems of a page response (Phase 7, decision 0014): one
 * policy with a well-formed nonce, scripts limited to that nonce ('strict-dynamic', no
 * 'unsafe-inline' or 'unsafe-eval'), every <script> and <style> element carrying the
 * nonce, the fixed restrictions present, and the page not cacheable (a nonce is single-use).
 */
function cspProblems(headers, html) {
  const csp = headers.get('content-security-policy') ?? '';
  const nonce = csp.match(/'nonce-([A-Za-z0-9+/]{22}==)'/)?.[1];
  if (!nonce) return [`no CSP nonce (${csp.slice(0, 60) || 'no policy'})`];
  const problems = [];
  const directive = (name) =>
    csp
      .split(';')
      .map((d) => d.trim())
      .find((d) => d.startsWith(`${name} `)) ?? '';
  const script = directive('script-src');
  const style = directive('style-src');
  if ((csp.match(/default-src/g) ?? []).length !== 1) problems.push('more than one policy');
  if (/unsafe-inline|unsafe-eval|unsafe-hashes|\*|https?:|data:/.test(script))
    problems.push(`script-src too broad: ${script}`);
  if (!script.includes(`'nonce-${nonce}'`) || !script.includes("'strict-dynamic'"))
    problems.push(`script-src not nonce-based: ${script}`);
  if (/unsafe-inline|\*|https?:/.test(style) || !style.includes(`'nonce-${nonce}'`))
    problems.push(`style-src not nonce-based: ${style}`);
  for (const required of [
    "default-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ]) {
    if (!csp.includes(required)) problems.push(`missing ${required}`);
  }
  // The one frame a page may show: Google Maps' embed, path included (decision 0015).
  const frames = directive('frame-src');
  if (frames !== `frame-src ${MAP_FRAME_SOURCE}`) problems.push(`frame-src is "${frames}"`);
  const elements = [...html.matchAll(/<(script|style)\b([^>]*)>/g)];
  const unsigned = elements.filter((m) => !m[2].includes(`nonce="${nonce}"`));
  if (unsigned.length) problems.push(`${unsigned.length} <${unsigned[0][1]}> without the nonce`);
  if (/<[a-z][^>]*\son[a-z]+=/i.test(html)) problems.push('inline event handler attribute');
  if (!/no-store/.test(headers.get('cache-control') ?? ''))
    problems.push(`cacheable (${headers.get('cache-control')})`);
  return problems;
}
function missingSecurityHeaders(headers) {
  return Object.entries(SECURITY_HEADERS)
    .filter(([name, expected]) => !(headers.get(name) ?? '').includes(expected))
    .map(([name]) => name);
}

const h1Text = (html) =>
  (html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '').replace(/<[^>]+>/g, '').trim();

async function checkStorefrontPages() {
  console.log('Storefront pages');
  const categories = content('categories.json');
  const products = content('products.json').filter((p) => p.isActive);
  const unpublished = content('designs.json').filter((d) => !d.isPublished);

  // Self-test: the scan must catch leaks planted in a fake page, or its "ok" means nothing.
  const planted = [
    '<img src="/_next/image?url=%2Fprivate-assets%2Freview%2Fdesigns%2Fx.jpg&amp;w=640">',
    '<img src="/images/products/ok.jpg" srcSet="/images/products/ok.jpg 1x, /_next/image?url=%2Fsecret%2Fy.jpg&amp;w=640 2x">',
    `<script>self.__next_f.push([1,${JSON.stringify(
      JSON.stringify({ facets: { id: 'x', isActive: true }, slug: unpublished[0]?.slug ?? 'x' }),
    )}])</script>`,
  ].join('');
  const caught = exposureProblems(planted, unpublished).join(' | ');
  check(
    [
      'private-assets',
      'isActive',
      'facet field isActive',
      'unpublished design',
      'image ',
      'image /_next/image?url=/secret/y.jpg',
    ].every((needle) => caught.includes(needle)),
    `exposure scan catches planted leaks (self-test): ${caught}`,
  );

  for (const [locale, dir] of [
    ['ar', 'rtl'],
    ['en', 'ltr'],
  ]) {
    const pages = [
      { path: '', h1: messages[locale].Home.heroTitle },
      { path: '/shop', h1: messages[locale].Shop.title },
      ...categories.map((c) => ({ path: `/shop/${c.slug}`, h1: c.name[locale] })),
      ...products.map((p) => ({ path: `/products/${p.slug}`, h1: p.name[locale] })),
    ];
    const issues = [];
    for (const page of pages) {
      const path = `/${locale}${page.path}`;
      const res = await get(path);
      const tag = htmlTag(res.body);
      if (res.status !== 200) issues.push(`${path}: status ${res.status}`);
      if (!tag.includes(`lang="${locale}"`) || !tag.includes(`dir="${dir}"`)) {
        issues.push(`${path}: <html> is not lang="${locale}" dir="${dir}"`);
      }
      if ((res.body.match(/<h1\b/g) ?? []).length !== 1)
        issues.push(`${path}: not exactly one <h1>`);
      if (h1Text(res.body) !== page.h1) issues.push(`${path}: <h1> is "${h1Text(res.body)}"`);
      if (!res.body.includes('<main id="main"')) issues.push(`${path}: no <main id="main">`);
      if (res.headers.get('set-cookie') !== null) issues.push(`${path}: sets a cookie`);
      const missing = missingSecurityHeaders(res.headers);
      if (missing.length) issues.push(`${path}: missing ${missing.join(', ')}`);
      for (const problem of cspProblems(res.headers, res.body)) issues.push(`${path}: ${problem}`);
      for (const problem of exposureProblems(res.body, unpublished))
        issues.push(`${path}: ${problem}`);
    }
    check(
      issues.length === 0,
      `${pages.length} ${locale} storefront pages: 200, lang/dir, one <h1>, security headers, nonce CSP on every script, no private or unpublished data in HTML or RSC payload` +
        (issues.length ? `\n        ${issues.slice(0, 12).join('\n        ')}` : ''),
    );

    // The product page's WhatsApp link carries the localized, encoded product name.
    const kitkat = products.find((p) => p.slug === 'kitkat-cake');
    if (kitkat) {
      const page = await get(`/${locale}/products/kitkat-cake`);
      const text = messages[locale].Product.whatsappMessage.replace('{name}', kitkat.name[locale]);
      const expected = `https://wa.me/962788890049?text=${encodeURIComponent(text)}`;
      check(
        page.body.includes(`href="${expected}"`),
        `/${locale}/products/kitkat-cake orders on WhatsApp with its name`,
      );
    }

    // Unknown categories and products, and unpublished design slugs, answer "not found".
    const title = messages[locale].NotFound.title;
    for (const path of [
      `/${locale}/shop/no-such-category`,
      `/${locale}/products/no-such-product`,
      `/${locale}/products/${unpublished[0]?.slug ?? 'space-cake'}`,
      `/${locale}/shop/${products[0]?.slug ?? 'kitkat-cake'}`,
    ]) {
      const res = await get(path);
      check(
        res.status === 404 && res.body.includes(title),
        `${path} answers 404 with "${title}" (got ${res.status})`,
      );
    }

    // Malformed and unexpected paths, sent exactly as written: no lookup bypass, no
    // reflected markup, and the security headers on the 404 page too.
    for (const path of [
      `/${locale}/products`,
      `/${locale}/products/KITKAT-CAKE`,
      `/${locale}/products/kitkat-cake/extra`,
      `/${locale}/shop/flavour-cakes/extra`,
      `/${locale}/products/kitkat-cake%2F..%2F..%2Fprivate-assets`,
      `/${locale}/products/..%2F..%2Fprivate-assets%2Freview%2Fproducts%2Fdespacito.jpg`,
      `/${locale}/shop/%3Cscript%3Ealert(1)%3C%2Fscript%3E`,
      `/${locale}/products/%00`,
    ]) {
      const res = await rawGet(path);
      const body = res.body.toString('utf8');
      const missing = missingSecurityHeaders(new Map(Object.entries(res.headers)));
      check(
        res.status === 404 && !body.includes('<script>alert(1)') && missing.length === 0,
        `${path} answers 404, reflects no markup, has security headers (got ${res.status}${missing.length ? `, missing ${missing.join(', ')}` : ''})`,
      );
    }
  }

  // The locale redirect and its target are covered too.
  const home = await rawGet('/');
  const missing = missingSecurityHeaders(new Map(Object.entries(home.headers)));
  check(
    home.status === 307 && missing.length === 0,
    `/ redirect carries the security headers${missing.length ? ` (missing ${missing.join(', ')})` : ''}`,
  );
}

// ------------------------------------------------- gallery and custom orders (Phase 6)

/** Checks shared by every page: returns a list of problems. */
function pageProblems(path, res, { locale, dir, h1 }, unpublished) {
  const problems = [];
  const tag = htmlTag(res.body);
  if (res.status !== 200) problems.push(`${path}: status ${res.status}`);
  if (!tag.includes(`lang="${locale}"`) || !tag.includes(`dir="${dir}"`))
    problems.push(`${path}: <html> is not lang="${locale}" dir="${dir}"`);
  if ((res.body.match(/<h1\b/g) ?? []).length !== 1) problems.push(`${path}: not one <h1>`);
  if (h1 && h1Text(res.body) !== h1) problems.push(`${path}: <h1> is "${h1Text(res.body)}"`);
  if (!res.body.includes('<main id="main"')) problems.push(`${path}: no <main id="main">`);
  if (res.headers.get('set-cookie') !== null) problems.push(`${path}: sets a cookie`);
  const missing = missingSecurityHeaders(res.headers);
  if (missing.length) problems.push(`${path}: missing ${missing.join(', ')}`);
  for (const problem of cspProblems(res.headers, res.body)) problems.push(`${path}: ${problem}`);
  for (const problem of exposureProblems(res.body, unpublished))
    problems.push(`${path}: ${problem}`);
  return problems;
}

const report = (problems) =>
  problems.length ? `\n        ${problems.slice(0, 12).join('\n        ')}` : '';

/** The hidden fields React renders for a server-action form, as name/value pairs. */
function actionFields(html) {
  const unescape = (value) =>
    value.replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&amp;', '&');
  return [
    ...html.matchAll(/<input type="hidden" name="(\$ACTION[^"]*)"(?: value="([^"]*)")?\/>/g),
  ].map(([, name, value = '']) => [name, unescape(value)]);
}

/** Posts the custom-order form as a browser without JavaScript would. */
async function postOrder(path, fields, { origin = BASE, hidden } = {}) {
  const form = new FormData();
  for (const [name, value] of hidden) form.append(name, value);
  for (const [name, value] of fields) form.append(name, value);
  const headers = origin === null ? {} : { Origin: origin };
  const res = await fetch(BASE + path, { method: 'POST', body: form, headers, redirect: 'manual' });
  return { status: res.status, headers: res.headers, body: await res.text() };
}

/** The prepared message in a response: the text of the ready panel's WhatsApp link. */
function preparedMessage(html) {
  const panel = html.split('id="order-ready-title"')[1] ?? '';
  const href = panel.match(/href="(https:\/\/wa\.me\/[^"]+)"/)?.[1];
  if (!href) return null;
  const url = new URL(href.replaceAll('&amp;', '&'));
  return { url, text: url.searchParams.get('text') };
}

async function checkGalleryAndCustomOrder() {
  console.log('Gallery and custom orders');
  const designs = content('designs.json');
  const published = designs.filter((d) => d.isPublished);
  const unpublished = designs.filter((d) => !d.isPublished);
  const [first] = published;

  for (const [locale, dir] of [
    ['ar', 'rtl'],
    ['en', 'ltr'],
  ]) {
    const m = messages[locale];
    const expect = { locale, dir };

    // Every page: the gallery, each published design, the custom-order form.
    const pages = [
      { path: '/our-work', h1: m.OurWork.title },
      ...published.map((d) => ({ path: `/our-work/${d.slug}`, h1: d.title[locale] })),
      { path: '/custom-order', h1: m.CustomOrder.title },
      { path: `/custom-order?design=${first.slug}`, h1: m.CustomOrder.title },
    ];
    const problems = [];
    for (const page of pages) {
      const path = `/${locale}${page.path}`;
      problems.push(
        ...pageProblems(path, await get(path), { ...expect, h1: page.h1 }, unpublished),
      );
    }
    check(
      problems.length === 0,
      `${pages.length} ${locale} gallery and order pages: 200, lang/dir, one <h1>, security headers, nonce CSP on every script, no private or unpublished data in HTML or RSC payload${report(problems)}`,
    );

    // The gallery lists every published design; each card links to its page and the form.
    const gallery = await get(`/${locale}/our-work`);
    const cards = [...gallery.body.matchAll(/data-design="([^"]+)"/g)].map((x) => x[1]);
    check(
      cards.length === published.length &&
        published.every(
          (d) =>
            gallery.body.includes(`href="/${locale}/our-work/${d.slug}"`) &&
            gallery.body.includes(`href="/${locale}/custom-order?design=${d.slug}"`),
        ),
      `/${locale}/our-work shows all ${published.length} published designs, each linking to its page and the order form (got ${cards.length})`,
    );

    // The form page: rendered per request, never cached; the design arrives as its slug.
    const chosen = await get(`/${locale}/custom-order?design=${first.slug}`);
    check(
      /no-store/.test(chosen.headers.get('cache-control') ?? ''),
      `/${locale}/custom-order is not cached (Cache-Control: ${chosen.headers.get('cache-control')})`,
    );
    check(
      chosen.body.includes(`name="design" value="${first.slug}"`) &&
        chosen.body.includes(first.title[locale]),
      `/${locale}/custom-order?design=${first.slug} shows the design and carries its slug`,
    );

    // Tampered references: the page opens without a design and reflects nothing.
    for (const query of [
      `design=${unpublished[0]?.slug ?? 'space-cake'}`,
      'design=no-such-design',
      `design=${first.slug}&design=${first.slug}`,
      `design=${first.slug.toUpperCase()}`,
      'design=..%2F..%2Fprivate-assets%2Freview',
      'design=%3Cscript%3Ealert(1)%3C%2Fscript%3E',
      'design=https%3A%2F%2Fevil.example',
      'design[]=x',
    ]) {
      const path = `/${locale}/custom-order?${query}`;
      const res = await rawGet(path);
      // Next.js keeps the request URL, still percent-encoded, in its router state
      // ("c" and "q" in the RSC payload). That echo is removed first, so the scan still
      // catches any decoded or rendered reflection of the value.
      const body = res.body.toString('utf8').split(query).join('[query]');
      const issues = pageProblems(
        path,
        { status: res.status, headers: new Map(Object.entries(res.headers)), body },
        { ...expect, h1: m.CustomOrder.title },
        unpublished,
      ).filter((p) => !p.includes('sets a cookie'));
      if (body.includes('name="design"')) issues.push('carries a design');
      if (/<script>alert|evil\.example|private-assets/.test(body))
        issues.push('reflects the query');
      check(
        issues.length === 0,
        `${path} opens without a design and reflects nothing${report(issues)}`,
      );
    }

    // Unknown and unpublished designs answer "not found", with the security headers.
    for (const path of [
      `/${locale}/our-work/${unpublished[0]?.slug ?? 'space-cake'}`,
      `/${locale}/our-work/no-such-design`,
      `/${locale}/our-work/${first.slug.toUpperCase()}`,
      `/${locale}/our-work/${first.slug}/extra`,
      `/${locale}/our-work/..%2F..%2Fprivate-assets`,
    ]) {
      const res = await rawGet(path);
      const missing = missingSecurityHeaders(new Map(Object.entries(res.headers)));
      check(
        res.status === 404 && missing.length === 0,
        `${path} answers 404 with the security headers (got ${res.status})`,
      );
    }
  }

  // The form posts without JavaScript (a server action): valid, invalid and hostile posts.
  const path = `/ar/custom-order?design=${first.slug}`;
  const hidden = actionFields((await get(path)).body);
  check(hidden.length >= 2, `${path} renders a form that posts without JavaScript`);

  const valid = await postOrder(
    path,
    [
      ['design', first.slug],
      ['writing', 'كل عام وأنت بخير'],
    ],
    {
      hidden,
    },
  );
  const prepared = preparedMessage(valid.body);
  check(
    valid.status === 200 &&
      missingSecurityHeaders(valid.headers).length === 0 &&
      prepared?.url.origin === 'https://wa.me' &&
      prepared.url.pathname === '/962788890049' &&
      [...prepared.url.searchParams.keys()].join() === 'text' &&
      prepared.text.includes(first.title.ar) &&
      prepared.text.includes('كل عام وأنت بخير'),
    `a valid post returns the WhatsApp link to the verified number with the design and details (got ${valid.status})`,
  );
  // Only the result panel: the footer rightly says orders are confirmed over WhatsApp.
  const panel = valid.body.split('id="order-ready-title"')[1]?.split('</form>')[0] ?? '';
  check(
    panel.includes(messages.ar.CustomOrder.readyTitle) &&
      !/تم تأكيد|تم إرسال|تم الطلب|order (is|has been) (confirmed|placed|sent)/.test(panel),
    'the result says the message is ready but not sent, and confirms no order',
  );

  const invalid = await postOrder(
    path,
    [
      ['design', first.slug],
      ['writing', 'ك'.repeat(41)],
    ],
    {
      hidden,
    },
  );
  check(
    invalid.status === 200 &&
      invalid.body.includes('id="order-error-summary"') &&
      invalid.body.includes(`value="${'ك'.repeat(41)}"`) &&
      preparedMessage(invalid.body) === null,
    'an invalid post returns the errors and keeps the entered text, with no link',
  );

  const hiddenDesign = await postOrder(
    path,
    [
      ['design', unpublished[0]?.slug ?? 'space-cake'],
      ['description', 'كيكة'],
    ],
    { hidden },
  );
  const withoutDesign = preparedMessage(hiddenDesign.body);
  check(
    withoutDesign !== null &&
      !unpublished.some((d) => withoutDesign.text.includes(d.title.ar)) &&
      hiddenDesign.body.includes(messages.ar.CustomOrder.designUnavailable),
    'a post naming an unpublished design leaves it out of the message and says so',
  );

  const markup = await postOrder(
    path,
    [
      ['design', first.slug],
      ['notes', '<img src=x onerror=alert(1)>'],
      ['name', 'A&text=B#C'],
    ],
    { hidden },
  );
  const escaped = preparedMessage(markup.body);
  check(
    !markup.body.includes('<img src=x onerror') &&
      escaped !== null &&
      [...escaped.url.searchParams.keys()].join() === 'text' &&
      escaped.text.includes('<img src=x onerror=alert(1)>') &&
      escaped.text.includes('A&text=B#C'),
    'posted markup and link characters stay text: escaped on the page, encoded in the link',
  );

  const tamperedLocale = hidden.map(([name, value]) => [
    name,
    value.replace('["ar",', '["<script>",'),
  ]);
  const fallback = await postOrder(path, [['design', first.slug]], { hidden: tamperedLocale });
  check(
    fallback.status === 200 &&
      preparedMessage(fallback.body)?.text.startsWith('مرحبا لابورتا') === true &&
      !fallback.body.includes('<script>",'),
    'a tampered language argument falls back to Arabic',
  );

  for (const [label, options, fields] of [
    ['another site', { origin: 'https://evil.example', hidden }, [['design', first.slug]]],
    ['a body over 32 KB', { hidden }, [['notes', 'x'.repeat(40_000)]]],
  ]) {
    const res = await postOrder(path, fields, options);
    check(
      res.status !== 200 && preparedMessage(res.body) === null && !res.body.includes('wa.me'),
      `a post from ${label} is refused (got ${res.status})`,
    );
  }

  // Browsers always send Origin with a POST, so a post without one is not a cross-site
  // request from a page; Next.js answers it. It gets the same checks as any other post,
  // and the action stores and sends nothing, so there is nothing for it to abuse.
  const noOrigin = await postOrder(
    path,
    [
      ['design', first.slug],
      ['writing', 'ك'.repeat(41)],
    ],
    {
      origin: null,
      hidden,
    },
  );
  check(
    noOrigin.status === 200 &&
      noOrigin.body.includes('id="order-error-summary"') &&
      preparedMessage(noOrigin.body) === null,
    'a post without an Origin header (not a browser) gets the same validation',
  );
}

// ----------------------------------------------- FAQ, contact and links (Phase 7 review)

// Menu prices as the site writes them (src/lib/format.ts and the Price messages).
const formatJod = (value, locale) =>
  new Intl.NumberFormat(`${locale}-u-nu-latn`, {
    style: 'currency',
    currency: 'JOD',
    currencyDisplay: locale === 'ar' ? 'symbol' : 'code',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 3,
  }).format(value);
const UNIT_WORDS = {
  ar: { kg: 'للكيلو', piece: 'للقطعة', cup: 'للكاسة' },
  en: { kg: 'per kg', piece: 'per piece', cup: 'per cup' },
};

async function checkMenuPrices() {
  console.log('Menu prices, units and servings');
  const products = content('products.json').filter((p) => p.isActive);
  const priced = products.filter((p) => p.variants.some((v) => v.priceJod !== null));
  for (const locale of ['ar', 'en']) {
    const problems = [];
    const shop = (await get(`/${locale}/shop`)).body;
    // The cards set the amount apart in its own element: compare the text, not the markup.
    const shopText = shop.replace(/<[^>]+>/g, '');
    const cards = (shop.match(/data-product="/g) ?? []).length;
    if (cards !== products.length) problems.push(`/${locale}/shop: ${cards} cards`);
    for (const product of products) {
      const path = `/${locale}/products/${product.slug}`;
      const page = (await get(path)).body;
      if (product.variants.length === 0 && !page.includes('data-price="on-request"'))
        problems.push(`${path}: no "price on request"`);
      for (const v of product.variants) {
        if (v.priceJod === null) continue;
        const price = formatJod(v.priceJod, locale);
        const text = v.unit ? `${price} ${UNIT_WORDS[locale][v.unit]}` : price;
        if (!page.includes(text)) problems.push(`${path}: no "${text}"`);
        if (!shopText.includes(text))
          problems.push(`/${locale}/shop: no "${text}" (${product.id})`);
        if (locale === 'en' && v.servings !== null) {
          const serves =
            product.variants.length > 1 ? `${v.servings} people` : `Serves ${v.servings}`;
          if (!page.includes(serves)) problems.push(`${path}: no "${serves}"`);
          if (!shopText.includes(`${text}, serves ${v.servings}`))
            problems.push(`/en/shop: no "${text}, serves ${v.servings}" (${product.id})`);
        }
      }
    }
    check(
      // 12 cake templates and 10 sweets from the owner's two menus, and the caramel cake,
      // priced by the owner in chat (the whole cake; servings not given).
      problems.length === 0 && priced.length === 23,
      `${locale}: ${priced.length} priced products show every price with its unit or servings where given, on the product page and the shop card; unpriced ones say "price on request"${report(problems)}`,
    );
  }
}

// Copy that says a category's items are in the shop also says which are made to order,
// whenever the category has both (src/content/content.test.ts checks the source files).
const IN_SHOP = { ar: /بالفاترينة|جاهز/, en: /in the shop|ready/i };
const TO_ORDER = { ar: /على الطلب/, en: /to order/i };
// The ready-made cakes copy before the menus added preorder templates to the category.
const ALWAYS_READY_COPY = [
  'جاهز بالفاترينة كل يوم، وسعره ثابت',
  'جاهز كل يوم، وسعره ثابت',
  'كيك بالنكهات جاهز كل يوم',
  'Ready in the shop window every day, at a fixed price',
  'Ready every day, at a fixed price',
  'Flavour cakes ready every day',
];
// What a visitor sees: the page markup without its scripts. Every page's data script carries
// all interface messages, including the dev-only design-system samples.
const visibleHtml = (html) =>
  html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

async function checkAvailabilityCopy() {
  console.log('In-shop and made-to-order copy');
  const products = content('products.json').filter((p) => p.isActive);
  const categories = content('categories.json');
  for (const locale of ['ar', 'en']) {
    const problems = [];
    const home = visibleHtml((await get(`/${locale}`)).body);
    const homeCopy = messages[locale].Home;
    let mixed = 0;
    for (const category of categories) {
      const own = products.filter((p) => p.categoryId === category.id);
      const has = (availability) => own.some((p) => p.availability === availability);
      if (!has('ready') || !has('preorder')) continue;
      mixed += 1;
      const path = `/${locale}/shop/${category.slug}`;
      const page = visibleHtml((await get(path)).body);
      for (const availability of ['ready', 'preorder']) {
        if (!page.includes(`data-availability="${availability}"`))
          problems.push(`${path}: no ${availability} item`);
      }
      const texts = [
        [path, page, category.description?.[locale]],
        [`/${locale}`, home, homeCopy.doorNote[category.slug]],
      ];
      if (category.slug === 'flavour-cakes')
        texts.push([`/${locale}`, home, homeCopy.featuredLede]);
      for (const [where, html, text] of texts) {
        if (!text || !IN_SHOP[locale].test(text)) continue;
        if (!TO_ORDER[locale].test(text))
          problems.push(`${where}: "${text}" leaves out made to order`);
        if (!html.includes(text)) problems.push(`${where}: "${text}" not shown`);
      }
      for (const old of ALWAYS_READY_COPY)
        if (page.includes(old)) problems.push(`${path}: "${old}"`);
    }
    for (const old of ALWAYS_READY_COPY)
      if (home.includes(old)) problems.push(`/${locale}: "${old}"`);
    check(
      problems.length === 0 && mixed === 2,
      `${locale}: the ${mixed} categories with items both in the shop and made to order say so, on the home page and their own pages${report(problems)}`,
    );
  }
}

async function checkInfoPagesAndLinks() {
  console.log('FAQ, contact and internal links');
  const unpublished = content('designs.json').filter((d) => !d.isPublished);
  const faq = content('faq.json');
  const items = faq.flatMap((g) => g.items);
  const hiddenItems = items.filter((i) => i.answer === null);
  const settings = content('settings.json');

  for (const [locale, dir] of [
    ['ar', 'rtl'],
    ['en', 'ltr'],
  ]) {
    const m = messages[locale];
    const expect = { locale, dir };

    const faqPath = `/${locale}/faq`;
    const faqPage = await get(faqPath);
    const faqProblems = pageProblems(faqPath, faqPage, { ...expect, h1: m.Faq.title }, unpublished);
    // Only stored answers are shown. Since 2026-12-06 every question in faq.json is answered:
    // the answers the owner had not given send the customer to WhatsApp (decision 0005).
    if (hiddenItems.length !== 0) faqProblems.push(`expected no unanswered question in faq.json`);
    const faqText = visibleHtml(faqPage.body);
    for (const item of items) {
      for (const text of [item.question[locale], item.answer?.[locale] ?? ''])
        if (!text || !faqText.includes(text)) faqProblems.push(`no "${text}"`);
    }
    const details = (faqPage.body.match(/<details\b/g) ?? []).length;
    if (details !== items.length || details !== 12)
      faqProblems.push(`${details} questions instead of ${items.length}`);
    if (/Messenger|ماسنجر/.test(faqText))
      faqProblems.push('names Messenger, which the order form does not open');
    check(
      faqProblems.length === 0,
      `${faqPath}: all ${items.length} questions answered, no Messenger, security headers, nonce CSP${report(faqProblems)}`,
    );

    const contactPath = `/${locale}/contact`;
    const contact = await get(contactPath);
    const contactProblems = pageProblems(
      contactPath,
      contact,
      { ...expect, h1: m.Contact.title },
      unpublished,
    );
    for (const href of [
      'href="https://wa.me/962788890049"',
      'href="tel:+962788890049"',
      'href="https://www.instagram.com/laportacake/"',
      'href="https://www.facebook.com/share/19r78WtxnX/"',
      'href="https://maps.app.goo.gl/MRRZ49LmJsrivkUa6"',
    ]) {
      if (!contact.body.includes(href)) contactProblems.push(`no ${href}`);
    }
    // The shop's map: Google's embed from the settings, exactly as given, inside a sandbox,
    // loaded only when scrolled near, and allowed by the page's frame-src.
    const mapEmbedUrl = content('settings.json').mapEmbedUrl;
    const frames = [...contact.body.matchAll(/<iframe\b[^>]*>/g)].map(([tag]) => tag);
    const map = frames[0] ?? '';
    const attribute = (name) => map.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? null;
    if (frames.length !== 1) contactProblems.push(`${frames.length} frames instead of 1`);
    if (!mapEmbedUrl?.startsWith(`${MAP_FRAME_SOURCE}?pb=`))
      contactProblems.push(`settings.json mapEmbedUrl is not a Google Maps embed`);
    if (attribute('src')?.replaceAll('&amp;', '&') !== mapEmbedUrl)
      contactProblems.push(`map src is ${attribute('src')}`);
    if (attribute('title') !== m.Contact.mapTitle)
      contactProblems.push(`map title is ${attribute('title')}`);
    if (attribute('loading') !== 'lazy') contactProblems.push('map is not lazy-loaded');
    if (
      attribute('sandbox') !==
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox'
    )
      contactProblems.push(`map sandbox is ${attribute('sandbox')}`);
    check(
      contactProblems.length === 0,
      `${contactPath}: verified contact links, the shop's Google map (sandboxed, lazy, allowed by frame-src), security headers${report(contactProblems)}`,
    );

    // About (built 2026-12-05 from confirmed facts only). Its intro is the store settings'
    // aboutIntro since 2026-12-06, so the owner can replace it with the shop's story.
    const aboutPath = `/${locale}/about`;
    const about = await get(aboutPath);
    const aboutProblems = pageProblems(
      aboutPath,
      about,
      { ...expect, h1: m.About.title },
      unpublished,
    );
    if (!visibleHtml(about.body).includes(settings.aboutIntro[locale]))
      aboutProblems.push(`no intro from settings.json aboutIntro`);
    for (const required of [
      `href="/${locale}/shop/flavour-cakes"`,
      `href="/${locale}/custom-order"`,
      `href="/${locale}/contact"`,
      'href="https://wa.me/962788890049"',
      'shop-wedding-cake-angle.jpg',
    ]) {
      if (!about.body.includes(required)) aboutProblems.push(`no ${required.slice(0, 60)}`);
    }
    if (/<iframe\b/.test(about.body)) aboutProblems.push('has a frame');
    check(
      aboutProblems.length === 0,
      `${aboutPath}: confirmed facts, the shop photo, links to the sections, ordering and contact, security headers${report(aboutProblems)}`,
    );
  }

  // Every internal link on every page reachable from /ar and /en must answer 200, so
  // navigation never leads to "page not found".
  const queue = ['/ar', '/en'];
  const seen = new Set(queue);
  const linkedFrom = new Map();
  const dead = [];
  const framed = [];
  while (queue.length) {
    const path = queue.shift();
    const res = await get(path);
    if (res.status !== 200) {
      dead.push(`${path} (${res.status}, linked from ${[...(linkedFrom.get(path) ?? [])][0]})`);
      continue;
    }
    if (/<iframe\b/.test(res.body) && !MAP_PAGE.test(path)) framed.push(path);
    for (const [, href] of res.body.matchAll(/<a\b[^>]*\shref="(\/[^"#]*)/g)) {
      const target = href.replaceAll('&amp;', '&');
      if (!linkedFrom.has(target)) linkedFrom.set(target, new Set());
      linkedFrom.get(target).add(path);
      if (!seen.has(target)) {
        seen.add(target);
        queue.push(target);
      }
    }
  }
  check(
    dead.length === 0 && seen.size > 100 && ['/ar/about', '/en/about'].every((p) => seen.has(p)),
    `every internal link on ${seen.size} reachable pages answers 200, and both About pages are linked${report(dead)}`,
  );
  check(
    framed.length === 0 && [...seen].some((p) => MAP_PAGE.test(p)),
    `no reachable page but the contact page has a frame${report(framed)}`,
  );
}

// ------------------------------------------------- Content Security Policy (Phase 7)

async function checkContentSecurityPolicy() {
  console.log('Content Security Policy and headers by response type');
  const nonceOf = (headers) =>
    (headers.get('content-security-policy') ?? '').match(/'nonce-([^']+)'/)?.[1] ?? null;

  // Self-test: the check must catch a page that breaks the rules.
  const fake = new Map([
    ['content-security-policy', "default-src 'self'; script-src 'self' 'unsafe-inline'"],
    ['cache-control', 'public, max-age=60'],
  ]);
  check(
    cspProblems(fake, '<script>x</script>').length > 0 &&
      cspProblems(
        new Map([
          [
            'content-security-policy',
            "default-src 'self'; script-src 'nonce-AAAAAAAAAAAAAAAAAAAAAA==' 'strict-dynamic' 'unsafe-eval'; style-src 'nonce-AAAAAAAAAAAAAAAAAAAAAA=='",
          ],
          ['cache-control', 'no-store'],
        ]),
        '<script nonce="AAAAAAAAAAAAAAAAAAAAAA=="></script><script>evil()</script><img onerror="x">',
      ).length >= 3,
    'CSP check catches unsafe policies, scripts without the nonce and inline handlers (self-test)',
  );

  // A new nonce for every response, never reused in another page. On Cloudflare a page's
  // copy is served from the cache with the nonce it was rendered with (decision 0026), so
  // the same page may repeat its nonce, but two pages never share one.
  const nonces = new Set();
  const nonceByPage = new Map();
  for (let i = 0; i < 6; i += 1) {
    const path = i % 2 ? '/en/shop' : '/ar';
    const nonce = nonceOf((await get(path)).headers);
    nonces.add(nonce);
    nonceByPage.set(path, [...(nonceByPage.get(path) ?? []), nonce]);
  }
  if (ON_CLOUDFLARE) {
    const shared = nonceByPage.get('/ar').some((n) => nonceByPage.get('/en/shop').includes(n));
    check(
      !nonces.has(null) && !shared,
      'pages never share a nonce (a cached page repeats its own, decision 0026)',
    );
  } else {
    check(!nonces.has(null) && nonces.size === 6, `6 page requests get 6 different nonces`);
  }

  // Error tracking (decision 0018). With NEXT_PUBLIC_SENTRY_DSN set at build, pages may
  // also connect to the Sentry project's ingest address and report violations there;
  // without it, nothing changes.
  const monitored = await get('/en');
  const policy = monitored.headers.get('content-security-policy') ?? '';
  const connect = policy
    .split(';')
    .find((d) => d.trim().startsWith('connect-src'))
    ?.trim();
  if (MONITORING_DSN) {
    const ingest = new URL(MONITORING_DSN).origin;
    check(
      connect === `connect-src 'self' ${ingest}` &&
        policy.includes(`report-uri ${ingest}/`) &&
        policy.includes('report-to csp-endpoint') &&
        (monitored.headers.get('reporting-endpoints') ?? '').startsWith(`csp-endpoint="${ingest}/`),
      `monitoring on: pages may send errors and policy reports to ${ingest} only`,
    );
  } else {
    check(
      connect === "connect-src 'self'" &&
        !/report-(uri|to)/.test(policy) &&
        !monitored.headers.has('reporting-endpoints'),
      'monitoring off: pages connect to this site only and report nothing',
    );
  }

  // Responses that are not page HTML: each type carries the right policy.
  const home = await rawGet('/');
  const homeHeaders = new Map(Object.entries(home.headers));
  check(
    home.status === 307 &&
      /'nonce-/.test(homeHeaders.get('content-security-policy') ?? '') &&
      missingSecurityHeaders(homeHeaders).length === 0,
    'the / redirect carries the page policy and the security headers',
  );

  // Client-side navigation fetches the RSC payload. Next.js first redirects a request
  // without its cache-busting parameter; the payload itself must carry the headers too.
  const rscHeaders = { RSC: '1' };
  let rsc = await fetch(`${BASE}/en/shop`, { headers: rscHeaders, redirect: 'manual' });
  if (rsc.status === 307 && rsc.headers.get('location')) {
    rsc = await fetch(new URL(rsc.headers.get('location'), BASE), {
      headers: rscHeaders,
      redirect: 'manual',
    });
  }
  const rscBody = await rsc.text();
  check(
    rsc.status === 200 &&
      (rsc.headers.get('content-type') ?? '').includes('text/x-component') &&
      /'nonce-/.test(rsc.headers.get('content-security-policy') ?? '') &&
      missingSecurityHeaders(rsc.headers).length === 0 &&
      !/<script/.test(rscBody),
    `RSC navigation payload carries the policy and headers (got ${rsc.status} ${rsc.headers.get('content-type')})`,
  );

  // 404 pages render per request too, so their scripts carry the nonce (the localized
  // "page not found" is drawn in the browser, decision 0012).
  for (const path of [
    '/ar/products/no-such-product',
    '/en/our-work/space-cake',
    '/x.php',
    '/api/x',
  ]) {
    const res = await fetch(BASE + path);
    const body = await res.text();
    const problems = cspProblems(res.headers, body);
    check(
      res.status === 404 && problems.length === 0,
      `${path} (404 after redirects) has the nonce policy on every script${report(problems)}`,
    );
  }

  // An address under a record page that is not a valid slug renders the localized 404
  // (decision 0017), with the nonce policy like every other page.
  for (const path of ['/en/products/KITKAT-CAKE', '/ar/shop/%E2%80%8Bcakes']) {
    const res = await fetch(BASE + path);
    const problems = cspProblems(res.headers, await res.text());
    check(
      res.status === 404 && problems.length === 0,
      `${path} (not a slug) answers the localized 404 with the nonce policy${report(problems)}`,
    );
  }

  // The dashboard's refresh call (decision 0017) is outside the proxy: no locale redirect,
  // the no-script file policy and the security headers. Without the right secret it
  // answers 404 (no secret configured) or 401, and never refreshes anything.
  const refresh = await fetch(`${BASE}/api/revalidate`, { method: 'POST', redirect: 'manual' });
  const refreshPolicy = refresh.headers.get('content-security-policy') ?? '';
  check(
    [401, 404].includes(refresh.status) &&
      refreshPolicy.includes("default-src 'none'") &&
      !refreshPolicy.includes('nonce-') &&
      missingSecurityHeaders(refresh.headers).length === 0,
    `POST /api/revalidate without the secret is refused under the file policy (got ${refresh.status})`,
  );

  // A form post without JavaScript renders the page again: same policy, nonce applied.
  const page = '/en/custom-order';
  const hidden = actionFields((await get(page)).body);
  const posted = await postOrder(page, [['description', 'A blue cake']], { hidden });
  const postProblems = cspProblems(posted.headers, posted.body);
  check(
    posted.status === 200 && postProblems.length === 0 && preparedMessage(posted.body) !== null,
    `Server Action response (no JavaScript) has the nonce policy${report(postProblems)}`,
  );

  // Files: the no-script file policy; the image optimizer keeps its sandbox policy.
  const html = (await get('/ar')).body;
  const chunk = html.match(/src="(\/_next\/static\/[^"]+\.js)"/)?.[1];
  for (const [label, path, expected] of [
    ['built script', chunk, "default-src 'none'"],
    ['public photo', '/images/products/kitkat-cake.jpg', "default-src 'none'"],
    [
      'optimized photo',
      '/_next/image?url=%2Fimages%2Fproducts%2Fkitkat-cake.jpg&w=640&q=75',
      'sandbox',
    ],
  ]) {
    const res = await rawGet(path ?? '/missing-chunk');
    const headers = new Map(Object.entries(res.headers));
    const csp = String(headers.get('content-security-policy') ?? '');
    check(
      res.status === 200 &&
        csp.includes(expected) &&
        !csp.includes('nonce-') &&
        headers.get('x-content-type-options') === 'nosniff',
      `${label} has a single no-script policy (${csp.slice(0, 40)}) and nosniff`,
    );
  }

  // A missing photo gets a short plain-text 404 under the file policy (app/images), not
  // the script-drawn "page not found", which that policy would leave blank. Traversal
  // attempts end there too, and nothing from the request is echoed.
  // Not cached, so a photo added later under the same name is found at once.
  for (const path of [
    '/images/products/no-such-photo.jpg',
    '/images/..%2f..%2fprivate-assets%2freview%2fdesigns%2fspace-cake.jpg',
    '/images/%3Cscript%3Ealert(1)%3C%2Fscript%3E.jpg',
  ]) {
    const res = await rawGet(path);
    const body = res.body.toString('utf8');
    const csp = String(res.headers['content-security-policy'] ?? '');
    check(
      res.status === 404 &&
        res.contentType.startsWith('text/plain') &&
        body === 'Not found\n' &&
        csp.includes("default-src 'none'") &&
        // On Cloudflare, OpenNext sends its own uncached form (private, no-cache, no-store…).
        (ON_CLOUDFLARE
          ? /\bno-store\b/.test(res.headers['cache-control'] ?? '')
          : res.headers['cache-control'] === 'no-store') &&
        res.headers['x-content-type-options'] === 'nosniff',
      `${path} answers a plain, uncached 404 with the file policy (got ${res.status} ${res.contentType}, ${res.headers['cache-control']})`,
    );
  }

  // A POST to an existing file fails inside Next.js's file server (before Phase 7 too,
  // docs/deployment.md): it must stay a generic error with the security headers.
  const filePost = await fetch(`${BASE}/images/products/kitkat-cake.jpg`, { method: 'POST' });
  const filePostBody = await filePost.text();
  check(
    filePost.status >= 400 &&
      filePostBody.length < 100 &&
      !/<|node_modules|at \w+ \(|\.ts:\d|[A-Z]:\\/.test(filePostBody) &&
      missingSecurityHeaders(filePost.headers).length === 0,
    `a POST to a photo gets a generic error with the security headers (got ${filePost.status})`,
  );

  // The optimizer serves /images only, without query strings (images.localPatterns).
  for (const url of [
    '%2Fimages%2Fproducts%2Fkitkat-cake.jpg%3Fv%3D1',
    '%2F_next%2Fstatic%2Fchunks%2Fx.js',
    '%2Fen%2Fshop',
  ]) {
    const res = await rawGet(`/_next/image?url=${url}&w=640&q=75`);
    check(
      res.status >= 400 && !res.contentType.startsWith('image/'),
      `image optimizer refuses ${decodeURIComponent(url)} (got ${res.status})`,
    );
  }

  // A path with broken percent-encoding fails inside Next.js before the proxy and the
  // header config run (framework behaviour, docs/deployment.md): the answer must still be
  // a short generic text with no stack, path or markup.
  const broken = await rawGet('/ar/%E0%A4%A');
  const brokenBody = broken.body.toString('utf8');
  check(
    broken.status >= 400 &&
      broken.contentType.startsWith('text/plain') &&
      brokenBody.length < 100 &&
      !/<|node_modules|at \w+ \(|\.ts:\d|[A-Z]:\\/.test(brokenBody),
    `a path with broken percent-encoding gets a generic plain-text error (got ${broken.status}, ${brokenBody.length} bytes)`,
  );

  // Not sent by the app: HSTS belongs to the HTTPS host (docs/deployment.md).
  check(
    !homeHeaders.has('strict-transport-security'),
    'no Strict-Transport-Security from the app (set by the HTTPS host)',
  );
}

// ---------------------------------------------------------------- search engines (decision 0021)

const SITE_ORIGIN = 'https://laportacake.com';
// Requests as they arrive on the shop's own address. Any other Host (this server's own
// 127.0.0.1, the Netlify address, a deploy preview) must stay out of search results.
const ON_SITE = { host: 'laportacake.com' };

const robotsMeta = (html) => html.match(/<meta name="robots" content="([^"]*)"/)?.[1] ?? null;
const canonicalLink = (html) => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] ?? null;

async function checkSearchEngines() {
  console.log('Search engines');

  // Pages: indexed with a canonical link on the shop's address only.
  for (const [path, canonical] of [
    ['/ar', '/ar'],
    ['/en/shop?category=flavour-cakes', '/en/shop'],
    ['/en/products/kitkat-cake', '/en/products/kitkat-cake'],
    ['/ar/our-work', '/ar/our-work'],
    ['/ar/custom-order?design=x', '/ar/custom-order'],
  ]) {
    const local = (await rawGet(path)).body.toString('utf8');
    const onSite = await rawGet(path, ON_SITE);
    const html = onSite.body.toString('utf8');
    check(
      robotsMeta(local) === 'noindex, nofollow',
      `${path} is noindex on any other address (got ${robotsMeta(local)})`,
    );
    check(
      onSite.status === 200 &&
        robotsMeta(html) === 'index, follow' &&
        !html.includes('noindex') &&
        canonicalLink(html) === SITE_ORIGIN + canonical &&
        canonicalLink(local) === SITE_ORIGIN + canonical,
      `${path} is indexed on laportacake.com, canonical ${canonical} (got ${onSite.status}, ${robotsMeta(html)}, ${canonicalLink(html)})`,
    );
  }
  const missing = (await rawGet('/ar/missing', ON_SITE)).body.toString('utf8');
  check(canonicalLink(missing) === null, '/ar/missing has no canonical link');

  // robots.txt: at the root (outside the proxy, so no locale redirect), under the
  // no-script file policy, open with the sitemap on the shop's address, closed elsewhere.
  const fileProblems = (res) => {
    const csp = String(res.headers['content-security-policy'] ?? '');
    const problems = [];
    if (res.status !== 200) problems.push(`status ${res.status}`);
    if (!csp.includes("default-src 'none'") || csp.includes('nonce-'))
      problems.push(`policy ${csp.slice(0, 40)}`);
    if (res.headers['x-content-type-options'] !== 'nosniff') problems.push('no nosniff');
    if (res.headers['set-cookie']) problems.push('sets a cookie');
    return problems;
  };
  const robotsLocal = await rawGet('/robots.txt');
  const robotsOnSite = await rawGet('/robots.txt', ON_SITE);
  const closed = robotsLocal.body.toString('utf8');
  const open = robotsOnSite.body.toString('utf8');
  check(
    fileProblems(robotsLocal).length === 0 &&
      robotsLocal.contentType.startsWith('text/plain') &&
      /^Disallow: \/$/m.test(closed) &&
      !closed.includes('Sitemap:'),
    `/robots.txt disallows everything on any other address${report(fileProblems(robotsLocal))}`,
  );
  check(
    fileProblems(robotsOnSite).length === 0 &&
      /^Allow: \/$/m.test(open) &&
      !/^Disallow:/m.test(open) &&
      open.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`),
    `/robots.txt on laportacake.com allows everything and names the sitemap${report(fileProblems(robotsOnSite))}`,
  );

  // sitemap.xml: every public page in both languages, each answering 200; nothing hidden.
  const sitemap = await rawGet('/sitemap.xml');
  const xml = sitemap.body.toString('utf8');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  check(
    fileProblems(sitemap).length === 0 &&
      sitemap.contentType.startsWith('application/xml') &&
      locs.includes(`${SITE_ORIGIN}/ar`) &&
      locs.includes(`${SITE_ORIGIN}/en/shop`) &&
      locs.includes(`${SITE_ORIGIN}/ar/products/kitkat-cake`) &&
      xml.includes(`hreflang="en" href="${SITE_ORIGIN}/en/products/kitkat-cake"`),
    `/sitemap.xml lists the pages with their other language (${locs.length} addresses)${report(fileProblems(sitemap))}`,
  );
  const broken = [];
  for (const loc of locs) {
    if (!loc.startsWith(`${SITE_ORIGIN}/`)) broken.push(loc);
    else if ((await rawGet(loc.slice(SITE_ORIGIN.length), ON_SITE)).status !== 200)
      broken.push(loc);
  }
  check(broken.length === 0, `every sitemap address answers 200${report(broken)}`);
  const hidden = [
    ...content('products.json')
      .filter((p) => !p.isActive)
      .map((p) => `/products/${p.slug}`),
    ...content('designs.json')
      .filter((d) => !d.isPublished)
      .map((d) => `/our-work/${d.slug}`),
  ];
  const listedHidden = hidden.filter((path) => locs.some((loc) => loc.endsWith(path)));
  check(
    listedHidden.length === 0,
    `/sitemap.xml leaves out ${hidden.length} hidden products and designs${report(listedHidden)}`,
  );
}

// ---------------------------------------------------------------- site icons (decision 0022)

const iconLinks = (html) =>
  [...html.matchAll(/<link rel="(icon|apple-touch-icon|manifest)" href="([^"]+)"([^>]*)>/g)].map(
    ([, rel, href, rest]) => ({ rel, path: href.split('?')[0], href, rest }),
  );
const ogImage = (html) => html.match(/<meta property="og:image" content="([^"]*)"/)?.[1] ?? null;

async function checkSiteIcons() {
  console.log('Site icons');

  // Every page names the tab icons, the home-screen icon and the manifest, each at the root.
  for (const path of ['/ar', '/en/shop', '/ar/missing']) {
    const links = iconLinks((await get(path)).body);
    const paths = links.map((l) => `${l.rel} ${l.path}`).sort();
    check(
      JSON.stringify(paths) ===
        JSON.stringify([
          'apple-touch-icon /apple-icon.png',
          'icon /favicon.ico',
          'icon /icon.png',
          'manifest /manifest.webmanifest',
        ]),
      `${path} links the favicon, the PNG icon, the Apple icon and the manifest (got ${paths.join(', ')})`,
    );
  }

  // The files themselves: outside the proxy (no locale redirect, no cookie) under the
  // no-script file policy, with the right type.
  const fileProblems = (res, type) => {
    const csp = String(res.headers['content-security-policy'] ?? '');
    const problems = [];
    if (res.status !== 200) problems.push(`status ${res.status}`);
    if (!res.contentType.startsWith(type)) problems.push(`type ${res.contentType}`);
    if (!csp.includes("default-src 'none'") || csp.includes('nonce-'))
      problems.push(`policy ${csp.slice(0, 40)}`);
    if (res.headers['x-content-type-options'] !== 'nosniff') problems.push('no nosniff');
    if (res.headers['set-cookie']) problems.push('sets a cookie');
    return problems;
  };
  for (const [path, type] of [
    // Cloudflare's static files name the same type by its registered name.
    ['/favicon.ico', ON_CLOUDFLARE ? 'image/vnd.microsoft.icon' : 'image/x-icon'],
    ['/icon.png', 'image/png'],
    ['/apple-icon.png', 'image/png'],
    ['/manifest.webmanifest', 'application/manifest+json'],
  ]) {
    const problems = fileProblems(await rawGet(path), type);
    check(
      problems.length === 0,
      `${path} is served as ${type} under the file policy${report(problems)}`,
    );
  }

  // The manifest's icons are the shop's logo at the sizes phones ask for.
  const manifest = JSON.parse((await rawGet('/manifest.webmanifest')).body.toString('utf8'));
  const icons = manifest.icons ?? [];
  const iconProblems = [];
  for (const icon of icons) {
    const problems = fileProblems(await rawGet(icon.src), 'image/png');
    if (problems.length) iconProblems.push(`${icon.src}: ${problems.join(', ')}`);
  }
  check(
    icons.length === 3 &&
      icons.some((i) => i.sizes === '192x192') &&
      icons.some((i) => i.purpose === 'maskable') &&
      iconProblems.length === 0,
    `the manifest names 3 logo icons, each served${report(iconProblems)}`,
  );

  // The picture shown when a link is shared: the logo, by its full address on the shop's
  // own domain, whichever address served the page.
  for (const path of ['/ar', '/en/products/kitkat-cake']) {
    const image = ogImage((await get(path)).body);
    check(
      image === `${SITE_ORIGIN}/images/brand/share.jpg`,
      `${path} shares the logo picture (got ${image})`,
    );
  }
  const share = await rawGet('/images/brand/share.jpg');
  check(
    fileProblems(share, 'image/jpeg').length === 0 && share.body.length < 300_000,
    `the share picture is served and small enough for WhatsApp (${share.body.length} bytes)`,
  );
}

async function run() {
  console.log('Static output');
  const staticDir = join(app, '.next/static');
  if (!existsSync(staticDir)) {
    throw new Error('No production build found. Run `pnpm build` first.');
  }
  const bundles = listFiles(staticDir)
    .filter((f) => f.endsWith('.js'))
    .map((f) => ({ file: f, text: readFileSync(f, 'utf8') }));
  const containing = (needle) =>
    bundles.filter((b) => b.text.includes(needle)).map((b) => b.file.slice(staticDir.length + 1));

  check(containing('DATA_SOURCE').length === 0, 'browser bundles do not mention DATA_SOURCE');

  // Error tracking (decision 0018): the Sentry SDK ships only in a build made with
  // NEXT_PUBLIC_SENTRY_DSN, and never with source maps a visitor could download.
  const sentryFiles = containing('sentry_key');
  check(
    MONITORING_DSN ? sentryFiles.length > 0 : sentryFiles.length === 0,
    MONITORING_DSN
      ? 'monitoring on: the browser bundles include the Sentry SDK'
      : `monitoring off: browser bundles contain no Sentry code${sentryFiles.length ? ` (${sentryFiles.join(', ')})` : ''}`,
  );
  const sourceMaps = listFiles(staticDir).filter((f) => f.endsWith('.map'));
  check(sourceMaps.length === 0, `no source maps in the public build (found ${sourceMaps.length})`);

  // The content schemas validate data on the server. In the browser they would only add
  // weight (zod) and describe where private review images are kept.
  const schemaLeaks = [...containing('ZodError'), ...containing('private-assets')];
  check(
    schemaLeaks.length === 0,
    `browser bundles contain no zod or content schemas${schemaLeaks.length ? ` (${[...new Set(schemaLeaks)].join(', ')})` : ''}`,
  );

  console.log('Routes');

  const home = await get('/');
  check(home.status === 307, `/ answers 307 (got ${home.status})`);
  check(home.headers.get('location')?.endsWith('/ar') === true, `/ redirects to /ar`);
  noCookie(home, '/');

  for (const [locale, dir, other] of [
    ['ar', 'rtl', 'en'],
    ['en', 'ltr', 'ar'],
  ]) {
    const res = await get(`/${locale}`);
    const tag = htmlTag(res.body);
    check(res.status === 200, `/${locale} answers 200 (got ${res.status})`);
    check(tag.includes(`lang="${locale}"`), `/${locale} has <html lang="${locale}">`);
    check(tag.includes(`dir="${dir}"`), `/${locale} has <html dir="${dir}">`);
    check(res.body.includes(`href="/${other}"`), `/${locale} links to /${other} in the switcher`);
    noCookie(res, `/${locale}`);

    // Site shell (Phase 4): header navigation and the footer's verified contact links.
    const nav = messages[locale].Nav;
    check(
      res.body.includes(`href="/${locale}/shop"`) && res.body.includes(`>${nav.shop}</a>`),
      `/${locale} has the header navigation`,
    );
    check(
      ['https://wa.me/962788890049', 'https://maps.app.goo.gl/MRRZ49LmJsrivkUa6'].every((url) =>
        res.body.includes(url),
      ),
      `/${locale} has the footer's WhatsApp and map links`,
    );

    // Night mode (decisions 0016 and 0019): a switch in the header; night shows by default
    // (pressed switch, no data-theme), the page arrives in the palette the visitor chose
    // (theme cookie), any other cookie value is ignored, and the server never sets the
    // cookie itself. The footer is a deep area, dark in both palettes.
    const night = messages[locale].Theme.night;
    const toggle = res.body.match(/<button type="button" aria-pressed="(true|false)"[^>]*>/);
    check(
      toggle?.[1] === 'true' &&
        res.body.includes(`<span class="sr-only">${night}</span></button>`) &&
        !htmlTag(res.body).includes('data-theme') &&
        res.body.includes('class="palette-deep '),
      `/${locale} has the night-mode switch, on by default; the footer is a deep area`,
    );
    const themeProblems = [];
    for (const [cookie, expected] of [
      ['theme=dark', 'dark'],
      ['theme=light', 'light'],
      ['theme=blue', null],
      ['theme=dark%22%3E%3Cscript%3E', null],
    ]) {
      const themed = await fetch(`${BASE}/${locale}/shop`, { headers: { cookie } });
      const html = htmlTag(await themed.text());
      const shown = html.match(/data-theme="([^"]*)"/)?.[1] ?? null;
      if (themed.status !== 200 || shown !== expected)
        themeProblems.push(`${cookie}: data-theme ${shown} (status ${themed.status})`);
      if (themed.headers.get('set-cookie') !== null) themeProblems.push(`${cookie}: sets a cookie`);
    }
    check(
      themeProblems.length === 0,
      `/${locale}/shop arrives in the chosen palette (theme cookie), ignores other values and sets no cookie${report(themeProblems)}`,
    );

    const missing = await get(`/${locale}/missing`);
    const title = messages[locale].NotFound.title;
    check(missing.status === 404, `/${locale}/missing answers 404 (got ${missing.status})`);
    check(missing.body.includes(title), `/${locale}/missing shows "${title}"`);
    // Next.js 16 answers notFound() with a minimal HTML shell and renders the page in the
    // browser, so <html lang/dir> is only set after JavaScript runs (decision 0012).
    // The status and the localized text are what the server guarantees.
    noCookie(missing, `/${locale}/missing`);
  }

  const fr = await get('/fr');
  check(fr.status === 307, `/fr answers 307 (got ${fr.status})`);
  check(fr.headers.get('location')?.endsWith('/ar/fr') === true, '/fr redirects to /ar/fr');
  const arFr = await get('/ar/fr');
  check(arFr.status === 404, `/ar/fr answers 404 (got ${arFr.status})`);

  await checkStorefrontPages();
  await checkMenuPrices();
  await checkAvailabilityCopy();
  await checkGalleryAndCustomOrder();
  await checkInfoPagesAndLinks();
  await checkContentSecurityPolicy();
  await checkSearchEngines();
  await checkSiteIcons();

  // Product and design cards use next/image: approved photos are optimized, while private
  // review files are never served, through the optimizer or directly.
  const optimized = await get('/_next/image?url=%2Fimages%2Fproducts%2Fkitkat-cake.jpg&w=640&q=75');
  check(
    optimized.status === 200 &&
      optimized.headers.get('content-type')?.startsWith('image/') === true,
    `the image optimizer serves an approved photo (got ${optimized.status})`,
  );
  // Private review files and attempts to reach them through the optimizer or the static
  // file server: path traversal (plain and encoded), relative and absolute paths, Windows
  // backslashes, remote URLs. Each must be refused (4xx, or a 5xx from the optimizer for
  // backslashes, where Next.js redirects its own internal request) and must never return
  // image bytes. When the private files exist locally, the responses are also compared
  // with them byte for byte. Requests are sent raw, so "../" is not tidied away first.
  const privateFiles = [
    'private-assets/review/products/despacito.jpg',
    'private-assets/review/designs/space-cake.jpg',
  ]
    .map((file) => join(root, file))
    .filter((file) => existsSync(file))
    .map((file) => readFileSync(file));
  const opt = (url) => `/_next/image?url=${url}&w=640&q=75`;
  for (const path of [
    opt('%2Fprivate-assets%2Freview%2Fproducts%2Fdespacito.jpg'),
    opt('%2Fimages%2F..%2F..%2F..%2F..%2Fprivate-assets%2Freview%2Fproducts%2Fdespacito.jpg'),
    opt(
      '%2Fimages%2F%2E%2E%2F%2E%2E%2F%2E%2E%2F%2E%2E%2Fprivate-assets%2Freview%2Fdesigns%2Fspace-cake.jpg',
    ),
    opt('..%2F..%2Fprivate-assets%2Freview%2Fdesigns%2Fspace-cake.jpg'),
    opt('%2F..%5C..%5Cprivate-assets%5Creview%5Cdesigns%5Cspace-cake.jpg'),
    opt('%2Fimages%5C..%5C..%5C..%5C..%5Cprivate-assets%5Creview%5Cdesigns%5Cspace-cake.jpg'),
    opt(encodeURIComponent(join(root, 'private-assets/review/designs/space-cake.jpg'))),
    opt('%2F%2Fexample.com%2Fa.jpg'),
    opt('https%3A%2F%2Fexample.com%2Fa.jpg'),
    '/private-assets/review/products/despacito.jpg',
    '/private-assets/review/manifest.json',
    '/images/../private-assets/review/designs/space-cake.jpg',
    '/images/%2e%2e/%2e%2e/private-assets/review/designs/space-cake.jpg',
    '/images/..%2f..%2fprivate-assets%2freview%2fdesigns%2fspace-cake.jpg',
  ]) {
    // Since Phase 7 the proxy sees every page path, so a private path outside /images
    // first gets the locale redirect (/x → /ar/x). The redirect must stay on this site,
    // and where it leads must refuse too.
    const first = await rawGet(path);
    const location = String(first.headers.location ?? '');
    const redirected = first.status === 307 && /^\/(ar|en)\//.test(location);
    const res = redirected ? await rawGet(location) : first;
    const leaked = [first, res].some((r) =>
      privateFiles.some((file) => r.body.length > 0 && r.body.equals(file)),
    );
    check(
      (redirected || first.status >= 400) &&
        res.status >= 400 &&
        !res.contentType.startsWith('image/') &&
        !leaked,
      `refused, no private bytes: ${path} (got ${redirected ? `307 → ${res.status}` : res.status} ${res.contentType || '-'})`,
    );
  }
  console.log(
    `  info  byte comparison with ${privateFiles.length} private file(s) present locally` +
      (privateFiles.length === 0 ? ' (fresh clone: status and type checks only)' : ''),
  );

  for (const path of ['/ar/design-system', '/en/design-system/composites']) {
    const preview = await get(path);
    check(preview.status === 404, `${path} answers 404 in production (got ${preview.status})`);
  }
}

const server = spawn(
  process.execPath,
  ON_CLOUDFLARE
    ? [
        join(app, 'node_modules/wrangler/bin/wrangler.js'),
        'dev',
        '--port',
        String(PORT),
        '--ip',
        '127.0.0.1',
        '--show-interactive-dev-session=false',
      ]
    : [join(app, 'node_modules/next/dist/bin/next'), 'start', '-p', String(PORT)],
  {
    cwd: app,
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  },
);
let serverLog = '';
server.stdout.on('data', (d) => (serverLog += d));
server.stderr.on('data', (d) => (serverLog += d));

try {
  await waitForServer(server);
  await run();
} catch (error) {
  failures.push(error.message);
  console.error(`\n${error.message}\n${serverLog}`);
} finally {
  stop(server);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length === 0 ? 0 : 1);
