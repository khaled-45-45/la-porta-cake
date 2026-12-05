// The V1 storefront JSON content, for tests in this package.
import { readFileSync } from 'node:fs';

const contentDir = new URL('../../../apps/storefront/src/content/', import.meta.url);
const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`${name}.json`, contentDir), 'utf8')) as unknown;

export function readV1Content() {
  return {
    categories: read('categories'),
    products: read('products'),
    occasions: read('occasions'),
    designs: read('designs'),
    faq: read('faq'),
    settings: read('settings'),
  };
}
