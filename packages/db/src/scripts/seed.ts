import { readFile } from 'node:fs/promises';

import { seedContent } from '../seed';
import { closeDatabase, scriptDatabase } from './env';

/**
 * Copies the V1 JSON content from the storefront into the database, replacing the
 * content already there (users and the audit log are kept). Asks for --yes, because
 * changes made in the dashboard since the last seed are lost.
 */
if (!process.argv.includes('--yes')) {
  console.error(
    'This replaces all products, designs, FAQ and settings in the database with the JSON files.\n' +
      'Run again with --yes to continue: pnpm db:seed --yes',
  );
  process.exit(1);
}

const contentDir = new URL('../../../../apps/storefront/src/content/', import.meta.url);
const read = async (name: string) =>
  JSON.parse(await readFile(new URL(`${name}.json`, contentDir), 'utf8')) as unknown;

const db = scriptDatabase();
try {
  const content = await seedContent(db, {
    categories: await read('categories'),
    products: await read('products'),
    occasions: await read('occasions'),
    designs: await read('designs'),
    faq: await read('faq'),
    settings: await read('settings'),
  });
  console.log(
    `Seeded ${content.categories.length} categories, ${content.products.length} products, ` +
      `${content.occasions.length} occasions, ${content.designs.length} designs, ` +
      `${content.faq.length} FAQ groups and the store settings.`,
  );
} finally {
  await closeDatabase(db);
}
