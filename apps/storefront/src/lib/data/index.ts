import 'server-only';

import { createDatabase, createDbRepositories } from '@la-porta/db';
import type { Repositories } from '@la-porta/domain';
import { cache } from 'react';

import { readServerEnv } from '../env';
import { createLocalRepositories } from './local';

let repositories: Repositories | undefined;

/**
 * The repositories for the configured data source (decisions 0004 and 0017).
 * Pages and components get all data from here, never from data files directly.
 */
export function getRepositories(): Repositories {
  if (!repositories) {
    const env = readServerEnv();
    switch (env.dataSource) {
      case 'local':
        repositories = createLocalRepositories();
        break;
      case 'db':
        // One database read per page render, however many repository calls it makes.
        repositories = createDbRepositories(createDatabase(env.databaseUrl), { memo: cache });
        break;
    }
  }
  return repositories;
}
