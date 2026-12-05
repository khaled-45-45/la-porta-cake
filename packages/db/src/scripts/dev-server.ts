import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

/**
 * A local PostgreSQL for development, with nothing to install: PGlite (PostgreSQL compiled
 * to WebAssembly) behind the normal PostgreSQL protocol. Data is kept in `.data/pglite`
 * at the repository root (ignored by Git). Use it with
 *   DATABASE_URL=postgres://postgres@127.0.0.1:5433/postgres
 * For production use a managed PostgreSQL such as Neon (decision 0014).
 */
const PORT = Number(process.env.DEV_DB_PORT ?? 5433);
const dataDir = fileURLToPath(new URL('../../../../.data/pglite', import.meta.url));
mkdirSync(dataDir, { recursive: true });

const db = await PGlite.create(dataDir);
const server = new PGLiteSocketServer({ db, port: PORT, host: '127.0.0.1', maxConnections: 50 });
await server.start();
console.log(`Development database on postgres://postgres@127.0.0.1:${PORT}/postgres`);
console.log(`Data: ${dataDir}. Stop with Ctrl+C.`);

const stop = async () => {
  await server.stop();
  await db.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
