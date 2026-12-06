import type { ImageRef, StoreSettings } from '@la-porta/domain';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * PostgreSQL schema (decision 0017).
 *
 * - Tables mirror the zod schemas in `@la-porta/domain`. Text shown in both languages is
 *   stored as `*_ar` / `*_en` columns; an optional text is null in both.
 * - Images are stored as validated `ImageRef` JSON, because they are always read and
 *   written together with their record.
 * - Prices are whole fils (1 JOD = 1000 fils) so no amount is ever rounded.
 * - Every write goes through `admin-store.ts`, which validates with the domain schemas.
 */

const created = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow();

// ---------------------------------------------------------------- catalog

export const categories = pgTable('categories', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  descriptionAr: text('description_ar'),
  descriptionEn: text('description_en'),
  layout: text('layout', { enum: ['flavour-wall', 'menu-list'] }).notNull(),
  sort: integer('sort').notNull(),
  updatedAt: updated(),
});

export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    nameAr: text('name_ar').notNull(),
    nameEn: text('name_en').notNull(),
    descriptionAr: text('description_ar'),
    descriptionEn: text('description_en'),
    availability: text('availability', {
      enum: ['ready', 'preorder', 'unavailable', 'seasonal'],
    }).notNull(),
    prepLeadHours: integer('prep_lead_hours'),
    images: jsonb('images').$type<ImageRef[]>().notNull().default([]),
    sort: integer('sort').notNull(),
    isActive: boolean('is_active').notNull(),
    updatedAt: updated(),
  },
  (t) => [index('products_category_idx').on(t.categoryId)],
);

export const productVariants = pgTable(
  'product_variants',
  {
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    /** Null in both when the size is just its serving count or price unit. */
    labelAr: text('label_ar'),
    labelEn: text('label_en'),
    servings: integer('servings'),
    priceFils: integer('price_fils'),
    /** Null when the price is for the whole item; otherwise per kg, piece or cup. */
    unit: text('unit', { enum: ['kg', 'piece', 'cup'] }),
    source: text('source'),
    isDefault: boolean('is_default').notNull(),
    sort: integer('sort').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.id] }),
    check('price_fils_positive', sql`${t.priceFils} IS NULL OR ${t.priceFils} > 0`),
    check('label_both_or_neither', sql`(${t.labelAr} IS NULL) = (${t.labelEn} IS NULL)`),
    check('unit_needs_price', sql`${t.unit} IS NULL OR ${t.priceFils} IS NOT NULL`),
  ],
);

// ---------------------------------------------------------------- gallery

export const occasions = pgTable('occasions', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  nameAr: text('name_ar').notNull(),
  nameEn: text('name_en').notNull(),
  sort: integer('sort').notNull(),
  updatedAt: updated(),
});

export const designs = pgTable('designs', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  decoration: text('decoration', { enum: ['sugar', 'print', 'cream'] }).notNull(),
  isMini: boolean('is_mini').notNull(),
  image: jsonb('image').$type<ImageRef>().notNull(),
  sort: integer('sort').notNull(),
  isPublished: boolean('is_published').notNull(),
  updatedAt: updated(),
});

export const designOccasions = pgTable(
  'design_occasions',
  {
    designId: text('design_id')
      .notNull()
      .references(() => designs.id, { onDelete: 'cascade' }),
    occasionId: text('occasion_id')
      .notNull()
      .references(() => occasions.id, { onDelete: 'restrict' }),
    sort: integer('sort').notNull(),
  },
  (t) => [primaryKey({ columns: [t.designId, t.occasionId] })],
);

// ---------------------------------------------------------------- site

/** One row (id = 1) holding the validated StoreSettings. */
export const storeSettings = pgTable(
  'store_settings',
  {
    id: integer('id').primaryKey().default(1),
    data: jsonb('data').$type<StoreSettings>().notNull(),
    updatedAt: updated(),
  },
  (t) => [check('store_settings_single_row', sql`${t.id} = 1`)],
);

export const faqGroups = pgTable('faq_groups', {
  id: text('id').primaryKey(),
  titleAr: text('title_ar').notNull(),
  titleEn: text('title_en').notNull(),
  sort: integer('sort').notNull(),
});

export const faqItems = pgTable('faq_items', {
  id: text('id').primaryKey(),
  groupId: text('group_id')
    .notNull()
    .references(() => faqGroups.id, { onDelete: 'cascade' }),
  questionAr: text('question_ar').notNull(),
  questionEn: text('question_en').notNull(),
  answerAr: text('answer_ar'),
  answerEn: text('answer_en'),
  sort: integer('sort').notNull(),
});

// ---------------------------------------------------------------- dashboard users

export const ROLES = ['owner', 'staff'] as const;
export type Role = (typeof ROLES)[number];

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Stored lower-case. */
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role', { enum: ROLES }).notNull(),
  /** scrypt hash, see auth.ts. */
  passwordHash: text('password_hash').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  /**
   * Two-step sign-in (TOTP, see totp.ts). The key is set when setup starts and counts only
   * once a code from it was confirmed (`totpEnabledAt`). Required for owners.
   */
  totpSecret: text('totp_secret'),
  totpEnabledAt: timestamp('totp_enabled_at', { withTimezone: true }),
  /** The 30-second step of the last code used, so no code is accepted twice. */
  totpLastStep: integer('totp_last_step'),
  createdAt: created(),
});

/** Unused one-time recovery codes for a lost phone, as SHA-256 hashes (see totp.ts). */
export const recoveryCodes = pgTable(
  'recovery_codes',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.codeHash] })],
);

/**
 * A right password for an account with two-step sign-in waits here, for a few minutes,
 * until its code is typed. Looked up by the SHA-256 of the cookie token, like sessions.
 */
export const signInChallenges = pgTable('sign_in_challenges', {
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

/** Sessions are looked up by the SHA-256 of the cookie token; the token itself is never stored. */
export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: created(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

/**
 * Sign-in attempts per e-mail address (`key` is the address) and per network address
 * (`key` starts with "ip:"), to slow down password and code guessing.
 */
export const loginAttempts = pgTable('login_attempts', {
  key: text('key').primaryKey(),
  failures: integer('failures').notNull(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
});

/** Who changed what, and when. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: serial('id').primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action', { enum: ['create', 'update', 'delete'] }).notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id').notNull(),
    /** What changed, for account changes: e.g. "role:staff", "password", "two-step:on". */
    detail: text('detail'),
    at: created(),
  },
  (t) => [index('audit_log_at_idx').on(t.at)],
);
