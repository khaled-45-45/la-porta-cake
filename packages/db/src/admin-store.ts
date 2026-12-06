import {
  categorySchema,
  designSchema,
  faqGroupSchema,
  occasionSchema,
  productSchema,
  storeSettingsSchema,
  type Category,
  type ContentBundle,
  type Design,
  type FaqGroup,
  type Occasion,
  type Product,
  type ProductVariant,
  type StoreSettings,
} from '@la-porta/domain';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';

import type { Database, Transaction } from './client';
import {
  categoryRow,
  ContentError,
  designOccasionRows,
  designRow,
  faqRows,
  loadContentBundle,
  occasionRow,
  productRow,
  toJod,
  variantRows,
} from './content';
import { can, requirePermission, type Actor, type Permission } from './permissions';
import {
  auditLog,
  categories,
  designOccasions,
  designs,
  faqGroups,
  faqItems,
  occasions,
  products,
  productVariants,
  storeSettings,
  users,
} from './schema';

/**
 * Every change made from the dashboard (decision 0017).
 *
 * Each write: checks the actor's permission, validates the record with the domain
 * schema, applies it in a transaction, re-reads all content and checks it with the same
 * rules as the storefront (unique slugs, references, photo policy), records the change in
 * the audit log, and commits only if all of that passed. The public site therefore never
 * sees content it could not show.
 */

export type StoreErrorCode = 'invalid' | 'exists' | 'not-found' | 'in-use';

export class StoreError extends Error {
  constructor(
    readonly code: StoreErrorCode,
    message: string,
    readonly issues: string[] = [],
  ) {
    super(message);
    this.name = 'StoreError';
  }
}

export type Mode = 'create' | 'update';

/** All content including hidden products, unpublished designs and pending photos. */
export async function getAdminContent(db: Database): Promise<ContentBundle> {
  return loadContentBundle(db);
}

// ---------------------------------------------------------------- categories

export async function saveCategory(db: Database, actor: Actor, input: unknown, mode: Mode) {
  const category: Category = parse(categorySchema, input);
  await write(db, actor, 'catalog.structure', [mode, 'category', category.id], async (tx) => {
    await expectExistence(tx, categories, category.id, mode);
    await tx
      .insert(categories)
      .values(categoryRow(category))
      .onConflictDoUpdate({ target: categories.id, set: categoryRow(category) });
  });
  return category;
}

export async function deleteCategory(db: Database, actor: Actor, id: string) {
  await write(db, actor, 'catalog.structure', ['delete', 'category', id], async (tx) => {
    await expectExistence(tx, categories, id, 'update');
    await tx.delete(categories).where(eq(categories.id, id));
  });
}

// ---------------------------------------------------------------- products

/**
 * Saves a product. The source of each price (decision 0005) is never taken from the
 * form: the server records the signed-in account and the date whenever a price or
 * serving size changes, and keeps the earlier source when it does not.
 */
export async function saveProduct(
  db: Database,
  actor: Actor,
  input: unknown,
  mode: Mode,
  now = new Date(),
) {
  const parsed: Product = parse(productSchema, withPlaceholderSources(input));
  let product = parsed;
  await write(db, actor, 'catalog.edit', [mode, 'product', parsed.id], async (tx) => {
    await expectExistence(tx, products, parsed.id, mode);

    const current = await tx
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, parsed.id));
    const currentById = new Map(current.map((v) => [v.id, v]));
    const author = await authorOf(tx, actor, now);
    product = {
      ...parsed,
      variants: parsed.variants.map((v) => ({
        ...v,
        source: recordedSource(v, currentById.get(v.id), author),
      })),
    };

    if (!can(actor.role, 'catalog.prices')) {
      // Staff may edit everything about a product except its sizes and prices.
      const before = JSON.stringify(sortById(current.map(stripProduct)));
      const after = JSON.stringify(sortById(variantRows(product).map(stripProduct)));
      if (before !== after) requirePermission(actor, 'catalog.prices');
    }

    await tx
      .insert(products)
      .values(productRow(product))
      .onConflictDoUpdate({ target: products.id, set: productRow(product) });
    await tx.delete(productVariants).where(eq(productVariants.productId, product.id));
    const variants = variantRows(product);
    if (variants.length > 0) await tx.insert(productVariants).values(variants);
  });
  return product;
}

export async function deleteProduct(db: Database, actor: Actor, id: string) {
  await write(db, actor, 'catalog.structure', ['delete', 'product', id], async (tx) => {
    await expectExistence(tx, products, id, 'update');
    await tx.delete(products).where(eq(products.id, id));
  });
}

// ---------------------------------------------------------------- gallery

export async function saveOccasion(db: Database, actor: Actor, input: unknown, mode: Mode) {
  const occasion: Occasion = parse(occasionSchema, input);
  await write(db, actor, 'gallery.edit', [mode, 'occasion', occasion.id], async (tx) => {
    await expectExistence(tx, occasions, occasion.id, mode);
    await tx
      .insert(occasions)
      .values(occasionRow(occasion))
      .onConflictDoUpdate({ target: occasions.id, set: occasionRow(occasion) });
  });
  return occasion;
}

export async function deleteOccasion(db: Database, actor: Actor, id: string) {
  await write(db, actor, 'gallery.edit', ['delete', 'occasion', id], async (tx) => {
    await expectExistence(tx, occasions, id, 'update');
    await tx.delete(occasions).where(eq(occasions.id, id));
  });
}

export async function saveDesign(db: Database, actor: Actor, input: unknown, mode: Mode) {
  const design: Design = parse(designSchema, input);
  await write(db, actor, 'gallery.edit', [mode, 'design', design.id], async (tx) => {
    await expectExistence(tx, designs, design.id, mode);
    await tx
      .insert(designs)
      .values(designRow(design))
      .onConflictDoUpdate({ target: designs.id, set: designRow(design) });
    await tx.delete(designOccasions).where(eq(designOccasions.designId, design.id));
    await tx.insert(designOccasions).values(designOccasionRows(design));
  });
  return design;
}

export async function deleteDesign(db: Database, actor: Actor, id: string) {
  await write(db, actor, 'gallery.edit', ['delete', 'design', id], async (tx) => {
    await expectExistence(tx, designs, id, 'update');
    await tx.delete(designs).where(eq(designs.id, id));
  });
}

// ---------------------------------------------------------------- site

export async function saveSettings(db: Database, actor: Actor, input: unknown) {
  const settings: StoreSettings = parse(storeSettingsSchema, input);
  await write(db, actor, 'site.settings', ['update', 'settings', 'store'], async (tx) => {
    await tx
      .insert(storeSettings)
      .values({ id: 1, data: settings })
      .onConflictDoUpdate({
        target: storeSettings.id,
        set: { data: settings, updatedAt: new Date() },
      });
  });
  return settings;
}

/** Replaces the whole FAQ: groups and items in the given order. */
export async function saveFaq(db: Database, actor: Actor, input: unknown) {
  const groups: FaqGroup[] = parse(z.array(faqGroupSchema), input);
  await write(db, actor, 'site.faq', ['update', 'faq', 'all'], async (tx) => {
    await tx.delete(faqItems);
    await tx.delete(faqGroups);
    const rows = faqRows(groups);
    if (rows.groups.length > 0) await tx.insert(faqGroups).values(rows.groups);
    if (rows.items.length > 0) await tx.insert(faqItems).values(rows.items);
  });
  return groups;
}

// ---------------------------------------------------------------- audit

export async function listAudit(db: Database, actor: Actor, limit = 100) {
  requirePermission(actor, 'audit.read');
  return db
    .select({
      id: auditLog.id,
      at: auditLog.at,
      action: auditLog.action,
      entity: auditLog.entity,
      entityId: auditLog.entityId,
      detail: auditLog.detail,
      userName: users.name,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.userId))
    .orderBy(desc(auditLog.id))
    .limit(Math.min(Math.max(limit, 1), 500));
}

// ---------------------------------------------------------------- helpers

/** Gives every size a stand-in source so the schema accepts it; the real one is set later. */
function withPlaceholderSources(input: unknown): unknown {
  if (!input || typeof input !== 'object' || !Array.isArray((input as Product).variants)) {
    return input;
  }
  const record = input as { variants: unknown[] };
  return {
    ...record,
    variants: record.variants.map((v) =>
      v && typeof v === 'object' ? { ...v, source: 'set-by-server' } : v,
    ),
  };
}

/** "Name, 2026-12-05" in the shop's time zone. */
async function authorOf(tx: Transaction, actor: Actor, now: Date): Promise<string> {
  const [user] = await tx.select({ name: users.name }).from(users).where(eq(users.id, actor.id));
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman' }).format(now);
  return `${user?.name ?? 'Unknown account'}, ${date}`;
}

function recordedSource(
  variant: ProductVariant,
  before: typeof productVariants.$inferSelect | undefined,
  author: string,
): string | null {
  if (variant.priceJod === null && variant.servings === null) return null;
  const unchanged =
    before !== undefined &&
    before.source !== null &&
    toJod(before.priceFils) === variant.priceJod &&
    before.unit === variant.unit &&
    before.servings === variant.servings;
  return unchanged ? before.source : author;
}

type AuditEntry = ['create' | 'update' | 'delete', string, string];

async function write(
  db: Database,
  actor: Actor,
  permission: Permission,
  [action, entity, entityId]: AuditEntry,
  apply: (tx: Transaction) => Promise<void>,
): Promise<void> {
  requirePermission(actor, permission);
  try {
    await db.transaction(async (tx) => {
      await apply(tx);
      await loadContentBundle(tx);
      await tx.insert(auditLog).values({ userId: actor.id, action, entity, entityId });
    });
  } catch (error) {
    throw toStoreError(error);
  }
}

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new StoreError(
      'invalid',
      'The record is not valid.',
      result.error.issues.map((i) => `${i.path.join('.') || '(record)'}: ${i.message}`),
    );
  }
  return result.data;
}

type IdTable = typeof categories | typeof products | typeof occasions | typeof designs;

async function expectExistence(tx: Transaction, table: IdTable, id: string, mode: Mode) {
  // The tables differ only in their other columns; the id column is the same text key.
  const t = table as unknown as typeof categories;
  const found = (await tx.select({ id: t.id }).from(t).where(eq(t.id, id))).length > 0;
  if (mode === 'create' && found) throw new StoreError('exists', `"${id}" already exists.`);
  if (mode === 'update' && !found) throw new StoreError('not-found', `"${id}" was not found.`);
}

function toStoreError(error: unknown): unknown {
  if (error instanceof StoreError) return error;
  if (error instanceof ContentError) {
    return new StoreError(
      'invalid',
      'The change would make the content inconsistent.',
      error.issues,
    );
  }
  const code = pgCode(error);
  if (code === '23505') return new StoreError('exists', 'The id or slug is already in use.');
  // 23503: foreign key violation; 23001: ON DELETE RESTRICT.
  if (code === '23503' || code === '23001') {
    return new StoreError(
      'in-use',
      'It is still used by other records. Move or delete them first.',
    );
  }
  return error;
}

function pgCode(error: unknown): string | undefined {
  for (let e: unknown = error; e && typeof e === 'object'; e = (e as { cause?: unknown }).cause) {
    const code = (e as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return undefined;
}

const stripProduct = ({ productId: _productId, ...rest }: typeof productVariants.$inferInsert) =>
  rest;
const sortById = <T extends { id: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.id.localeCompare(b.id));
