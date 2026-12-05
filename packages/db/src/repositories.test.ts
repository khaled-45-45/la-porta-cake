import { describeRepositoryContract } from '@la-porta/domain/testing';
import { beforeAll, describe, expect, it } from 'vitest';

import type { Database } from './client';
import { loadContentBundle } from './content';
import { createDbRepositories } from './repositories';
import { seedContent } from './seed';
import { createLocalContentRepositories } from './test-repositories';
import { readV1Content } from './test-content';
import { createTestDatabase } from './testing';

let db: Database;

beforeAll(async () => {
  db = await createTestDatabase();
  await seedContent(db, readV1Content());
});

describeRepositoryContract('PostgreSQL (PGlite)', () => createDbRepositories(db));

describe('PostgreSQL repositories: same answers as the V1 JSON', () => {
  it('round-trips the whole JSON content unchanged', async () => {
    const seeded = await seedContent(db, readV1Content());
    expect(await loadContentBundle(db)).toEqual(seeded);
  });

  it('give exactly the public data the local repositories give', async () => {
    const fromDb = createDbRepositories(db);
    const fromJson = createLocalContentRepositories();
    expect(await fromDb.catalog.listProducts()).toEqual(await fromJson.catalog.listProducts());
    expect(await fromDb.catalog.listCategories()).toEqual(await fromJson.catalog.listCategories());
    expect(await fromDb.designs.listDesigns()).toEqual(await fromJson.designs.listDesigns());
    expect(await fromDb.designs.listOccasions()).toEqual(await fromJson.designs.listOccasions());
    expect(await fromDb.site.getSettings()).toEqual(await fromJson.site.getSettings());
    expect(await fromDb.site.listFaq()).toEqual(await fromJson.site.listFaq());
  });

  it('reads the database once per call through the memo', async () => {
    let loads = 0;
    const repos = createDbRepositories(db, {
      memo: (load) => {
        let cached: ReturnType<typeof load> | undefined;
        return () => {
          if (!cached) {
            loads += 1;
            cached = load();
          }
          return cached;
        };
      },
    });
    await repos.catalog.listProducts();
    await repos.designs.listDesigns();
    await repos.site.getSettings();
    expect(loads).toBe(1);
  });
});
