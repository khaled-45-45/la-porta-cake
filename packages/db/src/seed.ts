import type { ContentBundle } from '@la-porta/domain';

import type { Database } from './client';
import {
  categoryRow,
  checkContent,
  designOccasionRows,
  designRow,
  faqRows,
  occasionRow,
  productRow,
  variantRows,
} from './content';
import {
  categories,
  designOccasions,
  designs,
  faqGroups,
  faqItems,
  occasions,
  products,
  productVariants,
  storeSettings,
} from './schema';

/**
 * Replaces all content with the given bundle in one transaction (decision 0004:
 * "the PostgreSQL database in V2 can be seeded from the V1 JSON files").
 * Users, sessions and the audit log are kept.
 */
export async function seedContent(db: Database, input: unknown): Promise<ContentBundle> {
  const content = checkContent(input);

  await db.transaction(async (tx) => {
    // Children first, because of the foreign keys.
    await tx.delete(designOccasions);
    await tx.delete(designs);
    await tx.delete(occasions);
    await tx.delete(productVariants);
    await tx.delete(products);
    await tx.delete(categories);
    await tx.delete(faqItems);
    await tx.delete(faqGroups);
    await tx.delete(storeSettings);

    await tx.insert(categories).values(content.categories.map(categoryRow));
    if (content.products.length > 0) {
      await tx.insert(products).values(content.products.map(productRow));
    }
    const variants = content.products.flatMap(variantRows);
    if (variants.length > 0) await tx.insert(productVariants).values(variants);

    if (content.occasions.length > 0) {
      await tx.insert(occasions).values(content.occasions.map(occasionRow));
    }
    if (content.designs.length > 0) {
      await tx.insert(designs).values(content.designs.map(designRow));
      await tx.insert(designOccasions).values(content.designs.flatMap(designOccasionRows));
    }

    const faq = faqRows(content.faq);
    if (faq.groups.length > 0) await tx.insert(faqGroups).values(faq.groups);
    if (faq.items.length > 0) await tx.insert(faqItems).values(faq.items);

    await tx.insert(storeSettings).values({ id: 1, data: content.settings });
  });

  return content;
}
