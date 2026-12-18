// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { createSharedSnapshot } from './shared-snapshot';

describe('shared catalogue snapshot (Cloudflare)', () => {
  it('reads once per request, then shares the result while it is fresh', async () => {
    let time = 0;
    const snapshot = createSharedSnapshot<string>(60_000, () => time);
    const load = vi.fn(async () => 'catalogue');

    const first = snapshot.forRequest(load);
    await Promise.all([first(), first()]);
    expect(load).toHaveBeenCalledTimes(1);

    time = 59_999;
    expect(await snapshot.forRequest(load)()).toBe('catalogue');
    expect(load).toHaveBeenCalledTimes(1);

    time = 60_000;
    await snapshot.forRequest(load)();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('reads again after forget, as after a change saved in the dashboard', async () => {
    const snapshot = createSharedSnapshot<number>(60_000, () => 0);
    let reads = 0;
    const load = async () => ++reads;

    expect(await snapshot.forRequest(load)()).toBe(1);
    snapshot.forget();
    expect(await snapshot.forRequest(load)()).toBe(2);
  });

  it('never shares a failed read', async () => {
    const snapshot = createSharedSnapshot<string>(60_000, () => 0);
    await expect(snapshot.forRequest(() => Promise.reject(new Error('down')))()).rejects.toThrow(
      'down',
    );
    expect(await snapshot.forRequest(async () => 'back')()).toBe('back');
  });
});
