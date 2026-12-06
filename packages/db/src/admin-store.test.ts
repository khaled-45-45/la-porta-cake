import type { Product } from '@la-porta/domain';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  deleteCategory,
  deleteDesign,
  getAdminContent,
  listAudit,
  saveCategory,
  saveDesign,
  saveProduct,
  saveSettings,
  StoreError,
} from './admin-store';
import { createUser } from './auth';
import type { Database } from './client';
import { ForbiddenError, type Actor } from './permissions';
import { createDbRepositories } from './repositories';
import { seedContent } from './seed';
import { readV1Content } from './test-content';
import { createTestDatabase } from './testing';

let db: Database;
let owner: Actor;
let staff: Actor;

beforeAll(async () => {
  db = await createTestDatabase();
  owner = await createUser(db, null, {
    email: 'owner@example.test',
    name: 'Owner',
    role: 'owner',
    password: 'owner-password-1',
  });
  staff = await createUser(db, null, {
    email: 'staff@example.test',
    name: 'Staff',
    role: 'staff',
    password: 'staff-password-1',
  });
});

beforeEach(async () => {
  await seedContent(db, readV1Content());
});

async function product(slug: string): Promise<Product> {
  const found = (await getAdminContent(db)).products.find((p) => p.slug === slug);
  if (!found) throw new Error(`No product ${slug}`);
  return found;
}

describe('saving from the dashboard', () => {
  it('hides a product from the public site', async () => {
    const kitkat = await product('kitkat-cake');
    await saveProduct(db, staff, { ...kitkat, isActive: false }, 'update');
    expect(await createDbRepositories(db).catalog.getProductBySlug('kitkat-cake')).toBeNull();
  });

  it('lets the owner set a price, stored without rounding', async () => {
    const kitkat = await product('kitkat-cake');
    const variant = {
      id: 'large',
      label: { ar: 'كبير', en: 'Large' },
      servings: 12,
      priceJod: 18.125,
      unit: null,
      source: null,
      isDefault: true,
    };
    const now = new Date('2026-12-05T22:30:00Z'); // already 6 December in Amman
    await saveProduct(db, owner, { ...kitkat, variants: [variant] }, 'update', now);
    expect((await product('kitkat-cake')).variants).toEqual([
      { ...variant, source: 'Owner, 2026-12-06' },
    ]);
  });

  it('stores a size that is only a price per unit, without a name', async () => {
    const kitkat = await product('kitkat-cake');
    const variant = {
      id: 'per-kg',
      label: null,
      servings: null,
      priceJod: 14,
      unit: 'kg',
      source: null,
      isDefault: true,
    };
    const now = new Date('2026-12-05T10:00:00Z');
    await saveProduct(db, owner, { ...kitkat, variants: [variant] }, 'update', now);
    expect((await product('kitkat-cake')).variants).toEqual([
      { ...variant, source: 'Owner, 2026-12-05' },
    ]);
  });

  it('records who set a price from the account, never from the form', async () => {
    const kitkat = await product('kitkat-cake');
    const typed = {
      id: 'large',
      label: { ar: 'كبير', en: 'Large' },
      servings: null,
      priceJod: 10,
      unit: null,
      source: 'Someone else, 2020-01-01',
      isDefault: true,
    };
    const first = new Date('2026-12-01T10:00:00Z');
    await saveProduct(db, owner, { ...kitkat, variants: [typed] }, 'update', first);
    expect((await product('kitkat-cake')).variants[0]!.source).toBe('Owner, 2026-12-01');

    // Saving again without changing the price keeps the earlier record, whoever saves.
    const later = new Date('2026-12-09T10:00:00Z');
    const saved = await product('kitkat-cake');
    await saveProduct(db, staff, { ...saved, availability: 'preorder' }, 'update', later);
    await saveProduct(
      db,
      owner,
      { ...saved, variants: [{ ...typed, source: 'x' }] },
      'update',
      later,
    );
    expect((await product('kitkat-cake')).variants[0]!.source).toBe('Owner, 2026-12-01');

    // A new price is a new record.
    await saveProduct(
      db,
      owner,
      { ...saved, variants: [{ ...typed, priceJod: 11 }] },
      'update',
      later,
    );
    expect((await product('kitkat-cake')).variants[0]!.source).toBe('Owner, 2026-12-09');

    // So is the same amount for a different unit (a whole cake → per kg).
    const perKg = new Date('2026-12-10T10:00:00Z');
    await saveProduct(
      db,
      owner,
      { ...saved, variants: [{ ...typed, priceJod: 11, unit: 'kg' }] },
      'update',
      perKg,
    );
    expect((await product('kitkat-cake')).variants[0]!.source).toBe('Owner, 2026-12-10');

    // Without a price or serving size there is nothing to record.
    await saveProduct(db, owner, { ...saved, variants: [{ ...typed, priceJod: null }] }, 'update');
    expect((await product('kitkat-cake')).variants[0]!.source).toBeNull();
  });

  it('refuses price changes from staff but accepts their other edits', async () => {
    const kitkat = await product('kitkat-cake');
    const priced = {
      ...kitkat,
      variants: [
        {
          id: 'one',
          label: { ar: 'واحد', en: 'One' },
          servings: null,
          priceJod: 5,
          unit: null,
          source: 'Owner',
          isDefault: true,
        },
      ],
    };
    await expect(saveProduct(db, staff, priced, 'update')).rejects.toBeInstanceOf(ForbiddenError);

    await saveProduct(db, staff, { ...kitkat, availability: 'preorder' }, 'update');
    expect((await product('kitkat-cake')).availability).toBe('preorder');
  });

  it('rejects invalid records with the reasons', async () => {
    const kitkat = await product('kitkat-cake');
    const error = await saveProduct(db, owner, { ...kitkat, name: { ar: '', en: 'x' } }, 'update')
      .then(() => null)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StoreError);
    expect((error as StoreError).code).toBe('invalid');
    expect((error as StoreError).issues.join()).toMatch(/name\.ar/);
  });

  it('rejects a duplicate slug and leaves the database unchanged', async () => {
    const kitkat = await product('kitkat-cake');
    const copy = { ...kitkat, id: 'kitkat-copy' };
    await expect(saveProduct(db, owner, copy, 'create')).rejects.toMatchObject({ code: 'exists' });
    expect((await getAdminContent(db)).products.some((p) => p.id === 'kitkat-copy')).toBe(false);
  });

  it('rejects a reference to a category that does not exist', async () => {
    const kitkat = await product('kitkat-cake');
    await expect(
      saveProduct(db, owner, { ...kitkat, categoryId: 'no-such-category' }, 'update'),
    ).rejects.toBeInstanceOf(StoreError);
  });

  it('keeps "create" from overwriting an existing record', async () => {
    const [first] = (await getAdminContent(db)).categories;
    await expect(saveCategory(db, owner, first, 'create')).rejects.toMatchObject({
      code: 'exists',
    });
  });

  it('refuses to delete a category that still has products', async () => {
    const [first] = (await getAdminContent(db)).categories;
    await expect(deleteCategory(db, owner, first!.id)).rejects.toMatchObject({ code: 'in-use' });
  });

  it('keeps structure, settings and the audit log for the owner only', async () => {
    const content = await getAdminContent(db);
    await expect(saveCategory(db, staff, content.categories[0], 'update')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(saveSettings(db, staff, content.settings)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(listAudit(db, staff)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('lets staff publish and delete gallery designs, and records who did it', async () => {
    const [design] = (await getAdminContent(db)).designs.filter((d) => d.isPublished);
    await saveDesign(db, staff, { ...design, isPublished: false }, 'update');
    expect(await createDbRepositories(db).designs.getDesignBySlug(design!.slug)).toBeNull();

    await deleteDesign(db, staff, design!.id);
    const log = await listAudit(db, owner, 2);
    expect(log.map((e) => [e.action, e.entity, e.entityId, e.userName])).toEqual([
      ['delete', 'design', design!.id, 'Staff'],
      ['update', 'design', design!.id, 'Staff'],
    ]);
  });

  it('never publishes a design whose photo is pending review', async () => {
    const pending = (await getAdminContent(db)).designs.find(
      (d) => d.image.review.status === 'pending',
    );
    expect(pending).toBeDefined();
    await expect(
      saveDesign(db, owner, { ...pending, isPublished: true }, 'update'),
    ).rejects.toMatchObject({ code: 'invalid' });
  });
});
