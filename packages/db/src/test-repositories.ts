// In-memory repositories over the V1 JSON, to compare the database implementation with.
import { createInMemoryRepositories } from '@la-porta/domain';

import { checkContent } from './content';
import { readV1Content } from './test-content';

export function createLocalContentRepositories() {
  return createInMemoryRepositories(checkContent(readV1Content()));
}
