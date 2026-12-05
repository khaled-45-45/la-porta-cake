import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { createDatabase, type Database } from '../client';

// Command-line scripts read the same settings file as the apps: .env.local at the root.
const envFile = fileURLToPath(new URL('../../../../.env.local', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** For command-line scripts: connects using DATABASE_URL. */
export function scriptDatabase(): Database {
  return createDatabase(process.env.DATABASE_URL ?? '', { max: 1 });
}

export async function closeDatabase(db: Database): Promise<void> {
  await (db as unknown as { $client: { end(): Promise<void> } }).$client.end();
}
