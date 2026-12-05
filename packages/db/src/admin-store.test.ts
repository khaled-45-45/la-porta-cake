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
      source: 'Owner, 2026-12-05',
      isDefault: true,
    };
    await saveProduct(db, owner, { ...kitkat, variants: [variant] }, 'update');
    expect((await product('kitkat-cake')).variants).toEqual([variant]);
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
