import 'server-only';

import { closeDatabase, createDatabase, createDbRepositories } from '@la-porta/db';
import type { Repositories } from '@la-porta/domain';
import { after } from 'next/server';
import { cache } from 'react';

import { cloudflareRequest } from '../cloudflare';
import { readServerEnv } from '../env';
import { onCloudflare } from '../platform';
import { createLocalRepositories } from './local';
import { createSharedSnapshot } from './shared-snapshot';

let repositories: Repositories | undefined;

/** On Cloudflare: one set of repositories per request, keyed by the request's context. */
const requestRepositories = new WeakMap<object, Repositories>();

/** On Cloudflare: the last catalogue read, shared for a minute (lib/data/shared-snapshot.ts). */
const sharedCatalogue = createSharedSnapshot<Repositories>(60_000);

/**
 * The repositories for the configured data source (decisions 0004 and 0017).
 * Pages and components get all data from here, never from data files directly.
 */
export function getRepositories(): Repositories {
  if (repositories) return repositories;
  const env = readServerEnv();
  switch (env.dataSource) {
    case 'local':
      repositories = createLocalRepositories();
      return repositories;
    case 'db':
      if (onCloudflare()) return requestRepositoriesThroughHyperdrive();
      // One database read per page render, however many repository calls it makes.
      repositories = createDbRepositories(createDatabase(env.databaseUrl!), { memo: cache });
      return repositories;
  }
}

/**
 * After a change saved in the dashboard (/api/revalidate): the next page reads the
 * database again. Under Node.js nothing is kept between requests, so there is nothing to do.
 */
export function forgetSharedCatalogue(): void {
  sharedCatalogue.forget();
}

/**
 * A Worker cannot use a connection that an earlier request opened, so a request that must
 * read the catalogue opens its own, through Hyperdrive (decision 0025, as the dashboard
 * does in 0024). Hyperdrive keeps the real connections to Neon open between requests, so
 * opening one is a short local step. The connection is only opened when a query runs, and
 * closed once the response has been sent.
 */
function requestRepositoriesThroughHyperdrive(): Repositories {
  const { env, ctx } = cloudflareRequest();
  let found = requestRepositories.get(ctx);
  if (!found) {
    const address = env.HYPERDRIVE?.connectionString;
    if (!address) {
      throw new Error(
        'DATA_SOURCE=db on Cloudflare needs the HYPERDRIVE binding (wrangler.jsonc).',
      );
    }
    const database = createDatabase(address, { max: 2 });
    after(() => closeDatabase(database).catch(() => undefined));
    found = createDbRepositories(database, { memo: (load) => sharedCatalogue.forRequest(load) });
    requestRepositories.set(ctx, found);
  }
  return found;
}
