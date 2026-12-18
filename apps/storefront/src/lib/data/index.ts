import 'server-only';

import { closeDatabase, createDatabase, createDbRepositories } from '@la-porta/db';
import type { Repositories } from '@la-porta/domain';
import { after } from 'next/server';
import { cache } from 'react';

import { cloudflareRequest } from '../cloudflare';
import { readServerEnv } from '../env';
import { onCloudflare } from '../platform';
import { createLocalRepositories } from './local';

let repositories: Repositories | undefined;

/** On Cloudflare: one set of repositories per request, keyed by the request's context. */
const requestRepositories = new WeakMap<object, Repositories>();

/**
 * The repositories for the configured data source (decisions 0004 and 0017).
 * Pages and components get all data from here, never from data files directly.
 */
export function getRepositories(): Repositories {
  if (repositories) return repositories;
  const env = readServerEnv();
  if (env.dataSource === 'local') {
    repositories = createLocalRepositories();
    return repositories;
  }
  if (onCloudflare()) return requestRepositoriesFromHyperdrive();
  // One database read per page render, however many repository calls it makes.
  repositories = createDbRepositories(createDatabase(env.databaseUrl!), { memo: cache });
  return repositories;
}

/**
 * A Worker cannot use a connection that an earlier request opened, so each request gets
 * its own, through Hyperdrive (decision 0025), which keeps the real connections to Neon
 * open between requests. They are closed once the response has been sent.
 */
function requestRepositoriesFromHyperdrive(): Repositories {
  const { env, ctx } = cloudflareRequest();
  let found = requestRepositories.get(ctx);
  if (!found) {
    const address = env.HYPERDRIVE?.connectionString;
    if (!address) {
      throw new Error('The storefront needs the HYPERDRIVE binding. See wrangler.jsonc.');
    }
    const database = createDatabase(address, { max: 2 });
    after(() => closeDatabase(database).catch(() => undefined));
    found = createDbRepositories(database, { memo: cache });
    requestRepositories.set(ctx, found);
  }
  return found;
}
