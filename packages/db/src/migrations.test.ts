import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { afterAll, describe, expect, it } from 'vitest';

import type { Database } from './client';
import { loadContentBundle } from './content';
import { migrationsFolder } from './migrate';
import * as schema from './schema';
import { seedContent } from './seed';
import { readV1Content } from './test-content';
import { createTestDatabase } from './testing';

interface Journal {
  entries: { idx: number; tag: string }[];
}

/** A copy of the migrations folder holding only the migrations up to `lastTag`. */
function migrationsUpTo(lastTag: string): string {
  const source = migrationsFolder();
  const journal = JSON.parse(
    readFileSync(join(source, 'meta', '_journal.json'), 'utf8'),
  ) as Journal;
  const last = journal.entries.findIndex((e) => e.tag === lastTag);
  expect(last).toBeGreaterThanOrEqual(0);
  const entries = journal.entries.slice(0, last + 1);
  const folder = mkdtempSync(join(tmpdir(), 'la-porta-migrations-'));
  mkdirSync(join(folder, 'meta'));
  writeFileSync(join(folder, 'meta', '_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const { tag } of entries)
    copyFileSync(join(source, `${tag}.sql`), join(folder, `${tag}.sql`));
  return folder;
}

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders) rmSync(folder, { recursive: true, force: true });
});

/** A database filled before 0002: no About intro in the settings, the old FAQ answers. */
async function databaseBefore0002(): Promise<Database> {
  const folder = migrationsUpTo('0001_menu_units_and_map');
  folders.push(folder);
  const pg = drizzle(new PGlite(), { schema });
  await migrate(pg, { migrationsFolder: folder });
  const db = pg as unknown as Database;
  await seedContent(db, readV1Content());
  await db.execute(sql`UPDATE store_settings SET data = data - 'aboutIntro'`);
  await db.execute(sql`
    UPDATE faq_items SET answer_ar = NULL, answer_en = NULL
    WHERE id IN ('cancel-or-change', 'allergies', 'how-to-pay')`);
  await db.execute(sql`
    UPDATE faq_items SET
      answer_ar = 'بعد ما ينفتح واتساب أو إنستغرام أو ماسنجر من نموذج الطلب، أرسل الصورة بنفس المحادثة.',
      answer_en = 'After WhatsApp, Instagram or Messenger opens from the order form, send the photo in the same chat.'
    WHERE id = 'reference-photo'`);
  return db;
}

const answerOf = async (db: Database, id: string) =>
  (await loadContentBundle(db)).faq.flatMap((g) => g.items).find((i) => i.id === id)?.answer;

describe('migration 0002: About intro and FAQ answers', () => {
  it('brings a database filled before it to the V1 content', async () => {
    const db = await databaseBefore0002();
    await migrate(db as never, { migrationsFolder: migrationsFolder() });
    const v1 = await seedContent(await createTestDatabase(), readV1Content());
    const migrated = await loadContentBundle(db);
    expect(migrated.settings).toEqual(v1.settings);
    expect(migrated.faq).toEqual(v1.faq);
  });

  it('keeps answers the owner wrote in the dashboard', async () => {
    const db = await databaseBefore0002();
    const own = { ar: 'جواب المحل', en: "The shop's answer" };
    await db.execute(sql`
      UPDATE faq_items SET answer_ar = ${own.ar}, answer_en = ${own.en}
      WHERE id IN ('allergies', 'reference-photo')`);
    await migrate(db as never, { migrationsFolder: migrationsFolder() });
    expect(await answerOf(db, 'allergies')).toEqual(own);
    expect(await answerOf(db, 'reference-photo')).toEqual(own);
    expect(await answerOf(db, 'how-to-pay')).not.toBeNull();
  });
});
