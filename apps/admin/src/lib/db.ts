import 'server-only';

import { closeDatabase, createDatabase, type Database } from '@la-porta/db';
import { after } from 'next/server';

import { cloudflareRequest } from './cloudflare';
import { readAdminEnv } from './env';
import { onCloudflare } from './platform';

let db: Database | undefined;

/** On Cloudflare: one database handle per request, keyed by the request's context. */
const requestDatabases = new WeakMap<object, Database>();

export function getDb(): Database {
  if (onCloudflare()) return requestDatabase();
  db ??= createDatabase(readAdminEnv().databaseUrl!);
  return db;
}

/**
 * A Worker cannot use a connection that an earlier request opened, so each request gets
 * its own connections, through Hyperdrive (decision 0024). Hyperdrive keeps the real
 * connections to Neon open between requests, so opening one is a short local step.
 * They are closed once the response has been sent.
 */
function requestDatabase(): Database {
  const { env, ctx } = cloudflareRequest();
  let database = requestDatabases.get(ctx);
  if (!database) {
    const address = env.HYPERDRIVE?.connectionString;
    if (!address) {
      throw new Error('The dashboard needs the HYPERDRIVE binding. See wrangler.jsonc.');
    }
    const created = createDatabase(address, { max: 2 });
    requestDatabases.set(ctx, created);
    after(() => closeDatabase(created).catch(() => undefined));
    database = created;
  }
  return database;
}
