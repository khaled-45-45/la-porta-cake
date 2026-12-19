/**
 * Keeps the last catalogue read from the database for a short time, for every request the
 * same Worker instance answers (Cloudflare, decision 0025).
 *
 * Without it, every page and every link prefetch would read the whole catalogue again: a
 * Worker cannot keep database connections between requests, the free plan's Hyperdrive
 * allows 100,000 queries a day, and one catalogue read is nine queries.
 *
 * Only finished reads are shared, never a read still in flight: a Worker must not wait in
 * one request on input or output that another request started. A change saved in the
 * dashboard shows here at once (/api/revalidate calls `forget`), and in the other
 * instances after at most `maxAgeMs`.
 */
export interface SharedSnapshot<T> {
  /**
   * A loader for one request: the shared value while it is fresh, otherwise the request's
   * own read (at most once per request), which then becomes the shared value.
   */
  forRequest(load: () => Promise<T>): () => Promise<T>;
  /** Drops the shared value, so the next request reads again. */
  forget(): void;
}

export function createSharedSnapshot<T>(
  maxAgeMs: number,
  now: () => number = Date.now,
): SharedSnapshot<T> {
  let shared: { value: T; until: number } | undefined;

  return {
    forRequest(load) {
      let own: Promise<T> | undefined;
      return () => {
        if (shared && now() < shared.until) return Promise.resolve(shared.value);
        own ??= load().then((value) => {
          shared = { value, until: now() + maxAgeMs };
          return value;
        });
        return own;
      };
    },
    forget() {
      shared = undefined;
    },
  };
}
