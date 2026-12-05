import 'server-only';

import { createDatabase, type Database } from '@la-porta/db';

import { readAdminEnv } from './env';

let db: Database | undefined;

export function getDb(): Database {
  db ??= createDatabase(readAdminEnv().databaseUrl);
  return db;
}
