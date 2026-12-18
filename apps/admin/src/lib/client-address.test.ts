import { describe, expect, it } from 'vitest';

import { clientAddress } from './client-address';

const from = (headers: Record<string, string>) => clientAddress(new Headers(headers));

describe('the visitor network address for sign-in limits', () => {
  it('prefers x-real-ip, then the first x-forwarded-for entry', () => {
    expect(from({ 'x-real-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.1' })).toBe(
      '203.0.113.9',
    );
    expect(from({ 'x-forwarded-for': '198.51.100.1, 10.0.0.1' })).toBe('198.51.100.1');
  });

  it("prefers Netlify's connection address over the forwarded headers", () => {
    expect(
      from({
        'x-nf-client-connection-ip': '203.0.113.7',
        'x-real-ip': '198.51.100.3',
        'x-forwarded-for': '198.51.100.4, 203.0.113.7',
      }),
    ).toBe('203.0.113.7');
    expect(from({ 'x-nf-client-connection-ip': '2001:db8:5:6::9' })).toBe('2001:db8:5:6::/64');
    expect(from({ 'x-nf-client-connection-ip': 'bad', 'x-real-ip': '198.51.100.3' })).toBe(
      '198.51.100.3',
    );
  });

  it("on Cloudflare, trusts only Cloudflare's connection address", () => {
    const onCloudflare = (headers: Record<string, string>) =>
      clientAddress(new Headers(headers), true);
    expect(
      onCloudflare({
        'cf-connecting-ip': '203.0.113.8',
        'x-nf-client-connection-ip': '198.51.100.5',
        'x-real-ip': '198.51.100.6',
      }),
    ).toBe('203.0.113.8');
    expect(onCloudflare({ 'cf-connecting-ip': '2001:db8:7:8::1' })).toBe('2001:db8:7:8::/64');
    // Headers a visitor can send themselves count for nothing there.
    expect(
      onCloudflare({ 'x-nf-client-connection-ip': '198.51.100.5', 'x-forwarded-for': '1.2.3.4' }),
    ).toBeNull();
    // And elsewhere Cloudflare's header is just another header a visitor can send.
    expect(from({ 'cf-connecting-ip': '203.0.113.8' })).toBeNull();
  });

  it('ignores values that are not addresses', () => {
    expect(from({ 'x-real-ip': 'evil', 'x-forwarded-for': 'also evil' })).toBeNull();
    expect(from({ 'x-real-ip': 'nope', 'x-forwarded-for': '198.51.100.2' })).toBe('198.51.100.2');
    expect(from({})).toBeNull();
  });

  it('groups IPv6 addresses by their /64 network', () => {
    expect(from({ 'x-real-ip': '2001:db8:1:2:aaaa:bbbb:cccc:dddd' })).toBe('2001:db8:1:2::/64');
    expect(from({ 'x-real-ip': '2001:DB8:1:2::1' })).toBe('2001:db8:1:2::/64');
    expect(from({ 'x-real-ip': '2001:db8::1' })).toBe('2001:db8:0:0::/64');
    expect(from({ 'x-real-ip': '::1' })).toBe('0:0:0:0::/64');
    expect(from({ 'x-real-ip': 'fe80::1%eth0' })).toBe('fe80:0:0:0::/64');
  });

  it('reads IPv4 addresses written as IPv6 as plain IPv4', () => {
    expect(from({ 'x-real-ip': '::ffff:203.0.113.5' })).toBe('203.0.113.5');
  });
});
