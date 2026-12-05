import { createInMemoryRepositories, type Repositories } from '@la-porta/domain';

import type { Database } from './client';
import { loadContentBundle } from './content';

export interface DbRepositoriesOptions {
  /**
   * Wraps the snapshot loader, e.g. with React's `cache()` so one page render reads the
   * database once however many repository methods it calls. Default: no caching.
   */
  memo?: (load: () => Promise<Repositories>) => () => Promise<Repositories>;
}

/**
 * Repositories over PostgreSQL (decision 0014).
 *
 * The whole catalogue is a few dozen records, so each call reads a validated snapshot
 * and answers it with the in-memory implementation. Visibility rules, sorting and the
 * Arabic-aware search are therefore exactly those of V1 and of the repository contract.
 */
export function createDbRepositories(
  db: Database,
  { memo = (load) => load }: DbRepositoriesOptions = {},
): Repositories {
  const snapshot = memo(async () => createInMemoryRepositories(await loadContentBundle(db)));

  return {
    catalog: {
      listCategories: async () => (await snapshot()).catalog.listCategories(),
      getCategoryBySlug: async (slug) => (await snapshot()).catalog.getCategoryBySlug(slug),
      listProducts: async (filter) => (await snapshot()).catalog.listProducts(filter),
      getProductBySlug: async (slug) => (await snapshot()).catalog.getProductBySlug(slug),
    },
    designs: {
      listOccasions: async () => (await snapshot()).designs.listOccasions(),
      listDesigns: async (filter) => (await snapshot()).designs.listDesigns(filter),
      getDesignBySlug: async (slug) => (await snapshot()).designs.getDesignBySlug(slug),
    },
    site: {
      getSettings: async () => (await snapshot()).site.getSettings(),
      listFaq: async () => (await snapshot()).site.listFaq(),
    },
  };
}
