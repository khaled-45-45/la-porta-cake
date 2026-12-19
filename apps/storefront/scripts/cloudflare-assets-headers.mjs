// Writes .open-next/assets/_headers after `opennextjs-cloudflare build` (decision 0025).
//
// On Cloudflare, built files (/_next/static) and public photos (/images) are served
// straight from the Worker's static assets, so the headers from next.config.ts never reach
// them. This copies the rules that next build wrote to .next/routes-manifest.json into the
// `_headers` file that Cloudflare applies to those files, so they keep the security
// headers and the no-script Content-Security-Policy (decision 0014). Built files carry
// their hash in the name, so browsers may keep them for a year.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(`${app}.next/routes-manifest.json`, 'utf8'));

/** next.config.ts sources use `/:path*` for "everything below"; `_headers` uses `*`. */
function assetPath(source) {
  const path = source.replace(/\/:path\*$/, '/*');
  if (/[:()]/.test(path)) throw new Error(`No _headers form for the header source ${source}`);
  return path;
}

const rules = manifest.headers.map(({ source, headers }) => ({
  path: assetPath(source),
  headers: headers.map(({ key, value }) => `${key}: ${value}`),
}));
rules.push({
  path: '/_next/static/*',
  headers: ['Cache-Control: public, max-age=31536000, immutable'],
});

if (!rules.some((rule) => rule.path === '/*' && rule.headers.length > 0)) {
  throw new Error('routes-manifest.json has no headers for every path: check next.config.ts.');
}

const text = rules
  .map((rule) => [rule.path, ...rule.headers.map((line) => `  ${line}`)].join('\n'))
  .join('\n\n');
writeFileSync(`${app}.open-next/assets/_headers`, `${text}\n`);
console.log(`Wrote ${rules.length} header rules to .open-next/assets/_headers`);
