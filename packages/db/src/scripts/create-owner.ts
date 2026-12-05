import { createInterface } from 'node:readline/promises';

import { createUser } from '../auth';
import { closeDatabase, scriptDatabase } from './env';

/**
 * Creates a dashboard owner account. The password is typed in the terminal, never
 * passed as an argument, so it does not end up in the shell history.
 *   pnpm db:create-owner -- --email you@example.com --name "Your name"
 */
const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

const email = arg('email');
const name = arg('name');
if (!email || !name) {
  console.error('Usage: pnpm db:create-owner -- --email you@example.com --name "Your name"');
  process.exit(1);
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('Password (at least 10 characters): ');
rl.close();

const db = scriptDatabase();
try {
  const user = await createUser(db, null, { email, name, role: 'owner', password });
  console.log(`Owner account created for ${user.email}.`);
} finally {
  await closeDatabase(db);
}
