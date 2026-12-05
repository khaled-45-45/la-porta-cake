// Test helpers. Import from "@la-porta/db/testing" in tests only.
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

import type { Database } from './client';
import { migrationsFolder } from './migrate';
import * as schema from './schema';

/** A fresh in-memory PostgreSQL (PGlite) with all migrations applied. */
export async function createTestDatabase(): Promise<Database> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: migrationsFolder() });
  return db as unknown as Database;
}
