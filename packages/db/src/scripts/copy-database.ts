import { createDatabase } from '../client';
import { CopyError, copyDatabase } from '../copy';
import { migrateDatabase } from '../migrate';
import { closeDatabase, scriptDatabase } from './env';

/**
 * Starts a new database (e.g. production on Neon) from this computer's one, with the
 * products, prices, photos list, FAQ, settings and dashboard accounts as they are now.
 *   PowerShell: $env:TARGET_DATABASE_URL = "postgresql://…"; pnpm db:copy
 * The source is DATABASE_URL (from .env.local, the local database). The target gets all
 * migrations first and must hold no data. No address or data is printed.
 */
const targetUrl = process.env.TARGET_DATABASE_URL?.trim();
if (!targetUrl) {
  console.error('Set TARGET_DATABASE_URL to the new database first. See docs/deployment.md.');
  process.exit(1);
}
if (targetUrl === process.env.DATABASE_URL?.trim()) {
  console.error('TARGET_DATABASE_URL is the same database as DATABASE_URL.');
  process.exit(1);
}

const source = scriptDatabase();
const target = createDatabase(targetUrl, { max: 1 });
try {
  await migrateDatabase(target);
  const copied = await copyDatabase(source, target);
  for (const { table, rows } of copied) console.log(`${table}: ${rows}`);
  console.log('Copied. Sign-in sessions were not copied: sign in again on the new site.');
} catch (error) {
  if (!(error instanceof CopyError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await Promise.all([closeDatabase(source), closeDatabase(target)]);
}
