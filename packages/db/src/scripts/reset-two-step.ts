import { eq } from 'drizzle-orm';

import { resetTwoStep } from '../auth';
import { users } from '../schema';
import { closeDatabase, scriptDatabase } from './env';

/**
 * Turns off two-step sign-in for one account, for an owner who lost their phone and their
 * recovery codes. It needs the database address, so only someone who already controls
 * the database can run it. The account is signed out everywhere; an owner sets two-step
 * sign-in up again at the next sign-in.
 *   pnpm db:reset-two-step -- --email you@example.com
 */
const i = process.argv.indexOf('--email');
const email = i >= 0 ? process.argv[i + 1]?.trim().toLowerCase() : undefined;
if (!email) {
  console.error('Usage: pnpm db:reset-two-step -- --email you@example.com');
  process.exit(1);
}

const db = scriptDatabase();
try {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!user) {
    console.error(`No account with the e-mail ${email}.`);
    process.exitCode = 1;
  } else {
    await resetTwoStep(db, null, user.id);
    console.log(`Two-step sign-in is off for ${email}. Set it up again after signing in.`);
  }
} finally {
  await closeDatabase(db);
}
