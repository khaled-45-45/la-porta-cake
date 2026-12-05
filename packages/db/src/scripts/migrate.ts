import { migrateDatabase } from '../migrate';
import { closeDatabase, scriptDatabase } from './env';

const db = scriptDatabase();
try {
  await migrateDatabase(db);
  console.log('Migrations applied.');
} finally {
  await closeDatabase(db);
}
