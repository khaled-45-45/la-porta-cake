import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import * as schema from './schema';

/** A Drizzle database over this schema: node-postgres in the apps, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

/** The transaction handle passed to `db.transaction(...)` callbacks. */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

/** Anything that can run queries: the database or an open transaction. */
export type Executor = Database | Transaction;

/**
 * Connects to PostgreSQL. Managed databases (Neon) require TLS, which the
 * connection string turns on with `sslmode=require`.
 */
export function createDatabase(url: string, options: { max?: number } = {}): Database {
  if (!url) throw new Error('DATABASE_URL is not set. See .env.example.');
  const pool = new pg.Pool({ connectionString: url, max: options.max ?? 5 });
  pool.on('error', (error) => {
    console.error(error);
  });
  return drizzle(pool, { schema }) as unknown as Database;
}

/** Closes the connections of a database from `createDatabase`. */
export async function closeDatabase(db: Database): Promise<void> {
  await (db as unknown as { $client: pg.Pool }).$client.end();
}
