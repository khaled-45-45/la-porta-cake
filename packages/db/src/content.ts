import {
  contentBundleSchema,
  findContentIssues,
  type Category,
  type ContentBundle,
  type Design,
  type FaqGroup,
  type LocalizedText,
  type Occasion,
  type Product,
  type ProductVariant,
} from '@la-porta/domain';
import { asc } from 'drizzle-orm';

import type { Executor } from './client';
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

// ---------------------------------------------------------------- text and money

export function text(ar: string, en: string): LocalizedText {
  return { ar, en };
}

export function optionalText(ar: string | null, en: string | null): LocalizedText | null {
  return ar !== null && en !== null ? { ar, en } : null;
}

/** JOD amounts have three decimals at most, so fils are always whole. */
export const toFils = (jod: number | null) => (jod === null ? null : Math.round(jod * 1000));
export const toJod = (fils: number | null) => (fils === null ? null : fils / 1000);

// ---------------------------------------------------------------- domain → rows

export function categoryRow(c: Category): typeof categories.$inferInsert {
  return {
    id: c.id,
    slug: c.slug,
    nameAr: c.name.ar,
    nameEn: c.name.en,
    descriptionAr: c.description?.ar ?? null,
    descriptionEn: c.description?.en ?? null,
    layout: c.layout,
    sort: c.sort,
    updatedAt: new Date(),
  };
}

export function productRow(p: Product): typeof products.$inferInsert {
  return {
    id: p.id,
    slug: p.slug,
    categoryId: p.categoryId,
    nameAr: p.name.ar,
    nameEn: p.name.en,
    descriptionAr: p.description?.ar ?? null,
    descriptionEn: p.description?.en ?? null,
    availability: p.availability,
    prepLeadHours: p.prepLeadHours,
    images: p.images,
    sort: p.sort,
    isActive: p.isActive,
    updatedAt: new Date(),
  };
}

export function variantRows(p: Product): (typeof productVariants.$inferInsert)[] {
  return p.variants.map((v, sort) => ({
    productId: p.id,
    id: v.id,
    labelAr: v.label?.ar ?? null,
    labelEn: v.label?.en ?? null,
    servings: v.servings,
    priceFils: toFils(v.priceJod),
    unit: v.unit,
    source: v.source,
    isDefault: v.isDefault,
    sort,
  }));
}

export function occasionRow(o: Occasion): typeof occasions.$inferInsert {
  return {
    id: o.id,
    slug: o.slug,
    nameAr: o.name.ar,
    nameEn: o.name.en,
    sort: o.sort,
    updatedAt: new Date(),
  };
}

export function designRow(d: Design): typeof designs.$inferInsert {
  return {
    id: d.id,
    slug: d.slug,
    titleAr: d.title.ar,
    titleEn: d.title.en,
    decoration: d.decoration,
    isMini: d.isMini,
    image: d.image,
    sort: d.sort,
    isPublished: d.isPublished,
    updatedAt: new Date(),
  };
}

export function designOccasionRows(d: Design): (typeof designOccasions.$inferInsert)[] {
  return d.occasionIds.map((occasionId, sort) => ({ designId: d.id, occasionId, sort }));
}

export function faqRows(groups: readonly FaqGroup[]) {
  return {
    groups: groups.map((g, sort) => ({ id: g.id, titleAr: g.title.ar, titleEn: g.title.en, sort })),
    items: groups.flatMap((g) =>
      g.items.map((i, sort) => ({
        id: i.id,
        groupId: g.id,
        questionAr: i.question.ar,
        questionEn: i.question.en,
        answerAr: i.answer?.ar ?? null,
        answerEn: i.answer?.en ?? null,
        sort,
      })),
    ),
  };
}

// ---------------------------------------------------------------- rows → domain

/**
 * Reads all content and checks it with the same schemas and consistency rules as the
 * V1 JSON files. Includes inactive products, unpublished designs and pending images:
 * filtering for the public site happens in the repositories.
 */
export async function loadContentBundle(db: Executor): Promise<ContentBundle> {
  // One query at a time: inside a transaction there is a single connection, and
  // node-postgres does not allow concurrent queries on one connection.
  const categoryRows = await db
    .select()
    .from(categories)
    .orderBy(asc(categories.sort), asc(categories.id));
  const productRowsList = await db
    .select()
    .from(products)
    .orderBy(asc(products.sort), asc(products.id));
  const variantRowsList = await db
    .select()
    .from(productVariants)
    .orderBy(asc(productVariants.sort));
  const occasionRows = await db
    .select()
    .from(occasions)
    .orderBy(asc(occasions.sort), asc(occasions.id));
  const designRowsList = await db
    .select()
    .from(designs)
    .orderBy(asc(designs.sort), asc(designs.id));
  const designOccasionRowsList = await db
    .select()
    .from(designOccasions)
    .orderBy(asc(designOccasions.sort));
  const faqGroupRows = await db.select().from(faqGroups).orderBy(asc(faqGroups.sort));
  const faqItemRows = await db.select().from(faqItems).orderBy(asc(faqItems.sort));
  const settingsRows = await db.select().from(storeSettings);

  const settings = settingsRows[0]?.data;
  if (!settings) throw new Error('The database has no store settings. Run `pnpm db:seed`.');

  const variantsByProduct = groupBy(variantRowsList, (v) => v.productId);
  const occasionsByDesign = groupBy(designOccasionRowsList, (d) => d.designId);
  const itemsByGroup = groupBy(faqItemRows, (i) => i.groupId);

  const bundle = {
    categories: categoryRows.map((c): Category => ({
      id: c.id,
      slug: c.slug,
      name: text(c.nameAr, c.nameEn),
      description: optionalText(c.descriptionAr, c.descriptionEn),
      layout: c.layout,
      sort: c.sort,
    })),
    products: productRowsList.map((p): Product => ({
      id: p.id,
      slug: p.slug,
      categoryId: p.categoryId,
      name: text(p.nameAr, p.nameEn),
      description: optionalText(p.descriptionAr, p.descriptionEn),
      availability: p.availability,
      prepLeadHours: p.prepLeadHours,
      variants: (variantsByProduct.get(p.id) ?? []).map((v): ProductVariant => ({
        id: v.id,
        label: optionalText(v.labelAr, v.labelEn),
        servings: v.servings,
        priceJod: toJod(v.priceFils),
        unit: v.unit,
        source: v.source,
        isDefault: v.isDefault,
      })),
      images: p.images,
      sort: p.sort,
      isActive: p.isActive,
    })),
    occasions: occasionRows.map((o): Occasion => ({
      id: o.id,
      slug: o.slug,
      name: text(o.nameAr, o.nameEn),
      sort: o.sort,
    })),
    designs: designRowsList.map((d): Design => ({
      id: d.id,
      slug: d.slug,
      title: text(d.titleAr, d.titleEn),
      decoration: d.decoration,
      occasionIds: (occasionsByDesign.get(d.id) ?? []).map((o) => o.occasionId),
      isMini: d.isMini,
      image: d.image,
      sort: d.sort,
      isPublished: d.isPublished,
    })),
    faq: faqGroupRows.map((g): FaqGroup => ({
      id: g.id,
      title: text(g.titleAr, g.titleEn),
      items: (itemsByGroup.get(g.id) ?? []).map((i) => ({
        id: i.id,
        question: text(i.questionAr, i.questionEn),
        answer: optionalText(i.answerAr, i.answerEn),
      })),
    })),
    settings,
  };

  return checkContent(bundle);
}

/** Validates content and its cross-references; throws with every problem found. */
export function checkContent(content: unknown): ContentBundle {
  const parsed = contentBundleSchema.safeParse(content);
  if (!parsed.success) {
    throw new ContentError([`Content does not match the schemas:\n${parsed.error.message}`]);
  }
  const issues = findContentIssues(parsed.data);
  if (issues.length > 0) throw new ContentError(issues);
  return parsed.data;
}

export class ContentError extends Error {
  constructor(readonly issues: string[]) {
    super(`Content is inconsistent:\n- ${issues.join('\n- ')}`);
    this.name = 'ContentError';
  }
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = map.get(k);
    if (list) list.push(item);
    else map.set(k, [item]);
  }
  return map;
}
