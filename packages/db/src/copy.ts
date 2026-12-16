import { getTableName, is, type SQL, sql } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';

import type { Database } from './client';
import * as schema from './schema';

/**
 * Short-lived sign-in state. It is left behind on purpose: sessions and half-finished
 * sign-ins belong to the old database's site, and the attempt counters start afresh.
 */
const LEFT_BEHIND = new Set<unknown>([
  schema.sessions,
  schema.signInChallenges,
  schema.loginAttempts,
]);

/** Inserts per statement, well below PostgreSQL's limit of 65,535 parameters. */
const CHUNK = 200;

export class CopyError extends Error {}

/** Every table in the schema except the left-behind ones, parents before children. */
export function tablesToCopy(): PgTable[] {
  const all = Object.values(schema as Record<string, unknown>).filter((value): value is PgTable =>
    is(value, PgTable),
  );
  const wanted = all.filter((table) => !LEFT_BEHIND.has(table));
  const ordered: PgTable[] = [];
  const visit = (table: PgTable, path: PgTable[]) => {
    if (ordered.includes(table)) return;
    if (path.includes(table)) throw new CopyError(`Foreign keys loop at ${getTableName(table)}.`);
    for (const key of getTableConfig(table).foreignKeys) {
      const parent = key.reference().foreignTable;
      if (parent !== table) visit(parent, [...path, table]);
    }
    ordered.push(table);
  };
  for (const table of wanted) visit(table, []);
  return ordered.filter((table) => wanted.includes(table));
}

/** Rows of a raw query; node-postgres and PGlite both return them as `rows`. */
async function query<Row>(db: Database, statement: SQL): Promise<Row[]> {
  return ((await db.execute(statement)) as { rows: Row[] }).rows;
}

/** Hashes of the applied migrations, oldest first (Drizzle's own bookkeeping table). */
async function appliedMigrations(db: Database): Promise<string[]> {
  const rows = await query<{ hash: string }>(
    db,
    sql`SELECT hash FROM drizzle.__drizzle_migrations ORDER BY id`,
  );
  return rows.map((row) => row.hash);
}

async function countRows(db: Database, table: PgTable): Promise<number> {
  const rows = await query<{ n: number }>(db, sql`SELECT count(*)::int AS n FROM ${table}`);
  return Number(rows[0]?.n ?? 0);
}

export interface CopiedTable {
  table: string;
  rows: number;
}

/**
 * Copies the shop's data from one database to another: the catalogue, gallery, FAQ,
 * settings, dashboard accounts (with their passwords, two-step keys and recovery codes)
 * and the audit log. For starting a new production database from the local one.
 *
 * Both databases must have the same migrations applied, and the target must hold no data
 * yet, so nothing there is ever overwritten. Everything is written in one transaction:
 * if any row is refused, the target stays empty.
 */
export async function copyDatabase(source: Database, target: Database): Promise<CopiedTable[]> {
  const [from, to] = await Promise.all([appliedMigrations(source), appliedMigrations(target)]);
  if (from.join() !== to.join()) {
    throw new CopyError(
      from.length < to.length
        ? 'The source database is missing migrations: run pnpm db:migrate on it first.'
        : 'The source database has migrations this checkout does not know: update the code first.',
    );
  }

  const tables = tablesToCopy();
  for (const table of tables) {
    if ((await countRows(target, table)) > 0) {
      throw new CopyError(
        `The target database already holds data (table ${getTableName(table)}). ` +
          'Copy only into a new, empty database.',
      );
    }
  }

  const copied: CopiedTable[] = [];
  await target.transaction(async (tx) => {
    for (const table of tables) {
      const rows = await source.select().from(table);
      for (let i = 0; i < rows.length; i += CHUNK) {
        await tx.insert(table).values(rows.slice(i, i + CHUNK));
      }
      copied.push({ table: getTableName(table), rows: rows.length });
    }

    // Rows came with their ids, so move each serial counter past the highest copied id.
    for (const table of tables) {
      for (const column of getTableConfig(table).columns) {
        if (column.columnType !== 'PgSerial') continue;
        const name = getTableName(table);
        await tx.execute(sql`
          SELECT setval(
            pg_get_serial_sequence(${`"${name}"`}, ${column.name}),
            COALESCE(MAX(${sql.identifier(column.name)}), 0) + 1,
            false
          ) FROM ${table}`);
      }
    }
  });

  for (const { table, rows } of copied) {
    const written = await countRows(
      target,
      tables.find((t) => getTableName(t) === table)!,
    );
    if (written !== rows) {
      throw new CopyError(`Table ${table}: copied ${rows} rows but the target holds ${written}.`);
    }
  }
  return copied;
}
