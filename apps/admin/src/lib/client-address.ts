import { isIP } from 'node:net';

import { onCloudflare } from './platform';

/**
 * The visitor's network address, for the per-address sign-in limit (packages/db auth.ts).
 *
 * On Cloudflare Workers (decision 0024) only `cf-connecting-ip` counts: Cloudflare sets it
 * to the address it accepted the connection from and replaces any value the visitor sent,
 * while every other header below reaches the Worker as the visitor wrote it.
 *
 * Elsewhere: Netlify (decision 0020) puts the address it accepted the connection from in
 * `x-nf-client-connection-ip`, so that header comes first. Then `x-real-ip` and the first
 * `x-forwarded-for` entry, which Vercel and most other hosts behind a proxy set
 * themselves. On a host that passes these headers through unchecked, a visitor could
 * change their address at will; the limit per e-mail address still holds there. Returns
 * null when no address is known: then only that limit applies.
 *
 * An IPv6 address is cut to its /64 network, because one connection usually has a whole
 * /64 and could otherwise use a new address for every guess.
 */
export function clientAddress(
  headers: Pick<Headers, 'get'>,
  cloudflare = onCloudflare(),
): string | null {
  const candidates = cloudflare
    ? [headers.get('cf-connecting-ip')]
    : [
        headers.get('x-nf-client-connection-ip'),
        headers.get('x-real-ip'),
        headers.get('x-forwarded-for')?.split(',')[0],
      ];
  for (const candidate of candidates) {
    const value = candidate?.trim();
    if (!value || value.length > 100) continue;
    const version = isIP(value);
    if (version === 4) return value;
    if (version === 6) return ipv6Network(value);
  }
  return null;
}

/** "2001:db8:1:2:3:4:5:6" → "2001:db8:1:2::/64"; an IPv4-mapped address → the IPv4 address. */
function ipv6Network(address: string): string {
  const plain = address.toLowerCase().split('%')[0]!;
  const mapped = /^(?:0{0,4}:){0,5}:?ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(plain);
  if (mapped && isIP(mapped[1]!) === 4) return mapped[1]!;

  const toGroups = (part: string) =>
    part === ''
      ? []
      : part.split(':').flatMap((group) => {
          if (!group.includes('.')) return [group];
          const [a, b, c, d] = group.split('.').map(Number) as [number, number, number, number];
          return [((a << 8) | b).toString(16), ((c << 8) | d).toString(16)];
        });
  const [head = '', tail] = plain.split('::');
  const front = toGroups(head);
  const back = tail === undefined ? [] : toGroups(tail);
  const groups =
    tail === undefined
      ? front
      : [...front, ...Array<string>(8 - front.length - back.length).fill('0'), ...back];
  return `${groups
    .slice(0, 4)
    .map((g) => parseInt(g, 16).toString(16))
    .join(':')}::/64`;
}
