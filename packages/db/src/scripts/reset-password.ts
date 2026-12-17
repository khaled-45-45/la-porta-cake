import { createInterface } from 'node:readline/promises';

import { eq } from 'drizzle-orm';

import { PASSWORD_MIN_LENGTH, passwordSchema, updateUser } from '../auth';
import { users } from '../schema';
import { closeDatabase, scriptDatabase } from './env';

/**
 * Sets a new password for an account whose password was forgotten. It needs the database
 * address, so only someone who already controls the database can run it. Two-step sign-in
 * stays as it was; the account is signed out everywhere. The password is typed in the
 * terminal, never passed as an argument, so it does not end up in the shell history.
 *   pnpm db:reset-password -- --email you@example.com
 */
const i = process.argv.indexOf('--email');
const email = i >= 0 ? process.argv[i + 1]?.trim().toLowerCase() : undefined;
if (!email) {
  console.error('Usage: pnpm db:reset-password -- --email you@example.com');
  process.exit(1);
}

const db = scriptDatabase();
try {
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!user) {
    console.error(`No account with the e-mail ${email}.`);
    process.exitCode = 1;
  } else {
    // One line reader for both answers, so pasted or piped lines are not lost between them.
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const lines = rl[Symbol.asyncIterator]();
    const ask = async (prompt: string) => {
      process.stdout.write(prompt);
      const next = await lines.next();
      return next.done ? '' : next.value;
    };
    const password = await ask(`New password (at least ${PASSWORD_MIN_LENGTH} characters): `);
    const again = await ask('The same password again: ');
    rl.close();
    if (password !== again) {
      console.error('The two passwords are different. Nothing was changed.');
      process.exitCode = 1;
    } else if (!passwordSchema.safeParse(password).success) {
      console.error(
        `The password needs at least ${PASSWORD_MIN_LENGTH} characters. Nothing was changed.`,
      );
      process.exitCode = 1;
    } else {
      await updateUser(db, null, user.id, { password });
      console.log(`New password set for ${email}. Sign in with it and your authenticator code.`);
    }
  }
} finally {
  await closeDatabase(db);
}
