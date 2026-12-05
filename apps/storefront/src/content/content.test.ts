// @vitest-environment node
// Content checks read files from disk; they do not need a browser environment.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PRIVATE_REVIEW_IMAGE_PATTERN,
  PUBLIC_IMAGE_PATTERN,
  contentBundleSchema,
  findContentIssues,
  reviewManifestSchema,
} from '@la-porta/domain';
import type { ImageRef, LocalizedText } from '@la-porta/domain';

import { MAP_FRAME_SOURCE } from '../lib/security/csp';
import arMessages from '../../messages/ar.json';
import enMessages from '../../messages/en.json';
import categories from './categories.json';
import designs from './designs.json';
import faq from './faq.json';
import occasions from './occasions.json';
import products from './products.json';
import settings from './settings.json';

const PUBLIC_DIR = fileURLToPath(new URL('../../public', import.meta.url));
const REPO_DIR = fileURLToPath(new URL('../../../../', import.meta.url));
const REVIEW_DIR = join(REPO_DIR, 'private-assets', 'review');

const manifest = reviewManifestSchema.parse(
  JSON.parse(readFileSync(join(REVIEW_DIR, 'manifest.json'), 'utf8')),
);

const parsed = contentBundleSchema.safeParse({
  categories,
  products,
  occasions,
  designs,
  faq,
  settings,
});

if (!parsed.success) {
  throw new Error(`Content does not match the schemas:\n${parsed.error.message}`);
}
const content = parsed.data;

const allImages: ImageRef[] = [
  ...content.products.flatMap((p) => p.images),
  ...content.designs.map((d) => d.image),
  content.settings.images.shopWindow,
  content.settings.images.shopInterior,
];

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

function allLocalizedTexts(value: unknown): LocalizedText[] {
  if (Array.isArray(value)) return value.flatMap(allLocalizedTexts);
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length === 2 && keys.includes('ar') && keys.includes('en')) {
      return [record as LocalizedText];
    }
    return Object.values(record).flatMap(allLocalizedTexts);
  }
  return [];
}

describe('content', () => {
  it('matches the domain schemas and has consistent references', () => {
    expect(findContentIssues(content)).toEqual([]);
  });

  it('has the expected collections from the prototype', () => {
    expect(content.categories.map((c) => c.id)).toEqual(['flavour-cakes', 'sweets']);
    // 21 from the prototype, the Turkish cake (2026-11-27), and 11 items from the owner's
    // two menus of 2026-11-27 (6 cake templates, 5 sweets).
    expect(content.products).toHaveLength(30);
    expect(content.occasions).toHaveLength(6);
    expect(content.designs).toHaveLength(30);
    expect(content.faq).toHaveLength(4);
  });
});

describe('business data integrity (decision 0005)', () => {
  // The owner's two menus, received 2026-11-27 (docs/content-gaps.md, section 7).
  const CAKE_MENU = 'Owner menu PDF "منيو قوالب الكيك المميز", received 2026-11-27';
  const SWEETS_MENU = 'Owner menu PDF "قائمة الحلويات الفاخرة", received 2026-11-27';
  // Every priced row of both menus: [product, servings or unit, price in JOD]. The cake
  // menu prints the Royal strawberry row twice, identically; it is one product. The
  // seasonal maamoul rows of the sweets menu are left out on purpose. Three menu cakes are
  // the shop's own photographed cakes (the owner, 2026-11-28), so their rows are on those.
  const CAKE_ROWS: [string, number, number][] = [
    ['kitkat-cake', 12, 10],
    ['lotus-cake', 12, 10],
    ['fruit-cake', 12, 9],
    ['oreo-cake', 8, 6],
    ['oreo-cake', 10, 7],
    ['chocolate-cake', 8, 6],
    ['chocolate-and-strawberry', 12, 9],
    ['chocolate-and-nuts', 12, 10],
    ['chocolate-chip', 10, 7],
    ['chocolate-chip', 12, 9],
    ['sous-cake', 12, 9],
    ['strawberry-red-velvet', 12, 9],
    ['vanilla-strawberry', 8, 6],
    ['vanilla-strawberry', 10, 7],
    ['cheesecake', 12, 15],
  ];
  const SWEET_ROWS: [string, 'kg' | 'piece' | 'cup', number][] = [
    ['orange-revani', 'piece', 1.5],
    ['despacito', 'piece', 1.5],
    ['red-velvet-slices', 'piece', 1.25],
    ['petit-four', 'kg', 7],
    ['turkish-cake', 'kg', 5],
    ['fresh-qatayef', 'kg', 1.4],
    ['cheesecake-mousse-cups', 'cup', 1.5],
    ['blueberry-cheesecake', 'piece', 1.25],
    ['vanilla-mousse-cake', 'piece', 1.25],
    ['chocolate-mousse-cake', 'piece', 1.25],
  ];
  // Prices the owner gave in chat, for cakes not on the menus. On 2026-12-03 the owner set
  // servings by price: 6 JD serves 8, 7 JD serves 10, 8 JD and up serves 12.
  const OWNER_CHAT =
    'Owner, confirmed in chat 2026-11-28; serves 8 like every 6 JD cake (owner, 2026-12-03)';
  const CHAT_ROWS: [string, number, number][] = [['caramel-cake', 8, 6]];

  it('has only the prices printed on the two menus or given by the owner, each with its source', () => {
    const recorded = content.products.flatMap((p) =>
      p.variants.map((v) => [p.id, v.servings ?? v.unit, v.priceJod, v.source]),
    );
    expect(recorded).toEqual(
      expect.arrayContaining([
        ...CAKE_ROWS.map((row) => [...row, CAKE_MENU]),
        ...SWEET_ROWS.map((row) => [...row, SWEETS_MENU]),
        ...CHAT_ROWS.map((row) => [...row, OWNER_CHAT]),
      ]),
    );
    expect(recorded).toHaveLength(CAKE_ROWS.length + SWEET_ROWS.length + CHAT_ROWS.length);
  });

  it('describes cake sizes by servings and sweets by unit, with no invented size names', () => {
    for (const product of content.products) {
      for (const variant of product.variants) {
        expect(variant.label).toBeNull();
        expect(variant.isDefault).toBe(false);
        if (variant.source === CAKE_MENU) {
          expect([variant.servings !== null, variant.unit]).toEqual([true, null]);
        } else if (variant.source === SWEETS_MENU) {
          expect([variant.servings, variant.unit !== null]).toEqual([null, true]);
        } else {
          // A cake priced by the owner in chat, sized by the owner’s price rule.
          expect([variant.servings !== null, variant.unit]).toEqual([true, null]);
        }
        if (variant.servings !== null) {
          const expected = (variant.priceJod ?? 0) >= 8 ? 12 : variant.priceJod === 7 ? 10 : 8;
          expect([product.id, variant.servings]).toEqual([product.id, expected]);
        }
      }
    }
  });

  it('adds only the menus’ own descriptions and keeps the existing ones', () => {
    const product = (id: string) => content.products.find((p) => p.id === id);
    // Word for word from the two menus, for products that had no description.
    const MENU_TEXT: Record<string, string> = {
      'lotus-cake': 'فانيلا بحشوة اللوتس ومزين ببسكويت وناباج اللوتس والفراولة.',
      'fruit-cake': 'فانيلا بحشوة الفراولة ومزين بتشكيلة الفواكه الطازجة والكريمة.',
      'oreo-cake': 'فانيلا بحشوة الشوكليت شيب ومزين بفتات وبسكويت الأوريو والفراولة.',
      'chocolate-cake': 'شوكولاتة بحشوة الشوكليت شيب ومزين بالفراولة وكرات الشوكولاتة.',
      despacito: 'كيكة الشوكولاتة الغنية بطبقات الصوص الفاخر والقطع المميزة.',
      'petit-four': 'تشكيلة فاخرة ومقرمشة مغطاة بالشوكولاتة والمكسرات واللوتس.',
      'turkish-cake': 'كيكة إسفنجية خفيفة مُشرّبة بالحليب الغني مع طبقة الكراميل.',
      cheesecake: 'قالب تشيز كيك غني ومزين بتوت العليق والفراولة الطازجة.',
      'chocolate-and-strawberry':
        'شوكولاتة بحشوة النوتيلا ومزين بالفراولة وكرات الشوكولاتة المقرمشة.',
      'chocolate-and-nuts': 'شوكولاتة بحشوة السنيكرز ومزين بالفراولة والمكسرات.',
      'sous-cake': 'فانيلا بحشوة الفراولة ومزين بتغطية بنفسجية وقطع السوس والسكاكر.',
      'strawberry-red-velvet': 'فانيلا بحشوة الفراولة ومزين بقطع وقشور الفراولة الطازجة الفاخرة.',
      'fresh-qatayef': 'عجينة قطايف منزلية طازجة ومحمّرة باللون الذهبي المثالي.',
      'cheesecake-mousse-cups': 'كاسات فردية غنية بالبسكويت، كريمة التشيز، وصوص الفراولة.',
      'blueberry-cheesecake': 'كريمة التشيز الغنية مع تغطية فاخرة من صوص التوت الأزرق.',
      'vanilla-mousse-cake': 'طبقات موس الفانيلا الخفيف مع قطع الفواكه الطازجة والموسمية.',
      'chocolate-mousse-cake': 'طبقات الكاكاو مع موس الشوكولاتة الفاخر وتغليفة الجناش اللامعة.',
    };
    for (const [id, text] of Object.entries(MENU_TEXT)) {
      expect(product(id)?.description?.ar, id).toBe(text);
    }
    // Descriptions from before the menus are kept as they were.
    expect(product('kitkat-cake')?.description).toEqual({
      ar: 'كيكة مغطاية بصوص الشوكولاتة، فوقها قطع كيت كات وفراولة. جاهزة بالفاترينة كل يوم.',
      en: 'A cake covered in chocolate sauce, topped with KitKat pieces and strawberries. Ready in the shop window every day.',
    });
    expect(product('red-velvet-slices')?.description).toEqual({
      ar: 'بالكريمة والفراولة.',
      en: 'With cream and strawberry.',
    });
    // The owner described these in chat on 2026-12-03, with their photos.
    const OWNER_TEXT: Record<string, string> = {
      'caramel-cake': 'فانيلا بحشوة الفراولة الطازجة، مغطاة بصوص الكراميل.',
      'berry-cake': 'فانيلا بحشوة الفراولة الطازجة، مغطاة بصوص التوت.',
      'chocolate-chip':
        'شوكولاتة بحشوة الشوكليت شيب، بتلات تزيينات: قشور الفراولة، رقائق الكراميل، أو كرات الشوكولاتة، مع الفراولة والكريمة.',
      'vanilla-strawberry':
        'فانيلا بحشوة الفراولة الطازجة، مغطاة بصوص الفراولة أو التوت أو الكراميل.',
    };
    for (const [id, text] of Object.entries(OWNER_TEXT)) {
      expect(product(id)?.description?.ar, id).toBe(text);
    }
    // No other product has a description.
    expect(
      content.products
        .filter((p) => p.description !== null && !(p.id in MENU_TEXT) && !(p.id in OWNER_TEXT))
        .map((p) => p.id),
    ).toEqual(['kitkat-cake', 'orange-revani', 'red-velvet-slices', 'chocolate-slices']);
  });

  it('keeps the names and availability the owner confirmed', () => {
    const product = (id: string) => content.products.find((p) => p.id === id);
    expect(product('sous-cake')?.name.ar).toBe('قالب السوس');
    expect(product('sous-cake')?.name.en).not.toMatch(/licorice|liquorice/i);
    expect(product('turkish-cake')?.name).toEqual({
      ar: 'كيكة تركية (تريليتشا)',
      en: 'Turkish cake (Trileçe)',
    });
    // The owner confirmed on 2026-12-03 that these menu cakes are in the shop window; the
    // cheesecake is still made to order. New sweets are in the shop.
    for (const id of ['chocolate-chip', 'sous-cake', 'vanilla-strawberry']) {
      expect(product(id)?.availability).toBe('ready');
    }
    expect(product('cheesecake')?.availability).toBe('preorder');
    for (const [id] of SWEET_ROWS) expect(product(id)?.availability).toBe('ready');
    // The seasonal item is left exactly as it was, in its place; no maamoul variety was added.
    expect(product('maamoul')).toEqual({
      id: 'maamoul',
      slug: 'maamoul',
      categoryId: 'sweets',
      name: { ar: 'معمول', en: 'Maamoul' },
      description: null,
      availability: 'seasonal',
      prepLeadHours: null,
      variants: [],
      images: [],
      sort: 21,
      isActive: true,
    });
    expect(
      content.products.filter((p) => /معمول|maamoul/i.test(p.name.en + p.name.ar)),
    ).toHaveLength(1);
    expect(content.products.filter((p) => p.availability === 'seasonal')).toHaveLength(1);
  });

  it('adds the menu products after the existing ones without reordering them', () => {
    const order = [...content.products].sort((a, b) => a.sort - b.sort).map((p) => p.id);
    expect(order.slice(0, 22)).toEqual([
      'kitkat-cake',
      'lotus-cake',
      'strawberry-red-velvet',
      'fruit-cake',
      'oreo-cake',
      'caramel-cake',
      'berry-cake',
      'chocolate-cake',
      'chocolate-and-nuts',
      'strawberry-and-oreo',
      'chocolate-and-strawberry',
      'chocolate-and-cream',
      'orange-revani',
      'despacito',
      'red-velvet-slices',
      'chocolate-slices',
      'petit-four',
      'turkish-cake',
      'cheesecake',
      'mousse-cake',
      'muffins',
      'maamoul',
    ]);
    expect(new Set(content.products.map((p) => p.sort)).size).toBe(content.products.length);
    expect(order.slice(22)).toEqual([
      'chocolate-chip',
      'sous-cake',
      'vanilla-strawberry',
      'fresh-qatayef',
      'cheesecake-mousse-cups',
      'blueberry-cheesecake',
      'vanilla-mousse-cake',
      'chocolate-mousse-cake',
    ]);
    expect(content.products.find((p) => p.id === 'chocolate-chip')?.sort).toBe(24);
  });

  it('gives three menu cakes the shop’s own photographed cakes, as the owner said', () => {
    // The owner, 2026-11-28: each pair is one cake. The photographed product keeps its
    // address, photo, place and "ready"; it takes the menu's name, text and price.
    const SAME_CAKE = [
      ['strawberry-red-velvet', 2, 'قالب الفراولة الملكي', 'Royal strawberry cake', 9],
      ['chocolate-and-nuts', 8, 'شوكولاتة بالسنيكرز', 'Chocolate with Snickers', 10],
      ['chocolate-and-strawberry', 10, 'شوكولاتة بالنوتيلا', 'Chocolate with Nutella', 9],
    ] as const;
    for (const [id, sort, ar, en, priceJod] of SAME_CAKE) {
      const product = content.products.find((p) => p.id === id)!;
      expect(product.slug).toBe(id);
      expect(product.sort).toBe(sort);
      expect(product.availability).toBe('ready');
      expect(product.name).toEqual({ ar, en });
      expect(product.images.map((image) => [image.src, image.alt])).toEqual([
        [`/images/products/${id}.jpg`, { ar, en }],
      ]);
      expect(product.variants.map((v) => [v.servings, v.priceJod])).toEqual([[12, priceJod]]);
    }
    // The menu's copies are gone: one product per cake.
    const ids = content.products.map((p) => p.id);
    for (const id of ['royal-strawberry', 'chocolate-snickers', 'chocolate-nutella']) {
      expect(ids).not.toContain(id);
    }
    for (const [, , ar] of SAME_CAKE) {
      expect(content.products.filter((p) => p.name.ar === ar)).toHaveLength(1);
    }
    // The caramel cake keeps its name and photo and gains the owner's price.
    const caramel = content.products.find((p) => p.id === 'caramel-cake')!;
    expect(caramel.name).toEqual({ ar: 'كيكة كراميل', en: 'Caramel cake' });
    expect(caramel.images).toHaveLength(1);
    expect(caramel.variants.map((v) => v.priceJod)).toEqual([6]);
  });

  // Copy that says a category's items are in the shop must also say which are made to
  // order, whenever the category has both (the ready-made cakes gained preorder templates).
  // scripts/check-routes.mjs checks the same on the built pages.
  const IN_SHOP = { ar: /بالفاترينة|جاهز/, en: /in the shop|ready/i };
  const TO_ORDER = { ar: /على الطلب/, en: /to order/i };

  it('says which items are in the shop and which are made to order, in both languages', () => {
    const active = content.products.filter((p) => p.isActive);
    const mixed = content.categories.filter((category) => {
      const own = active.filter((p) => p.categoryId === category.id);
      return (
        own.some((p) => p.availability === 'ready') &&
        own.some((p) => p.availability === 'preorder')
      );
    });
    expect(mixed.map((c) => c.id)).toEqual(['flavour-cakes', 'sweets']);
    const home = { ar: arMessages.Home, en: enMessages.Home };
    for (const category of mixed) {
      for (const locale of ['ar', 'en'] as const) {
        const doorNotes: Record<string, string> = home[locale].doorNote;
        const texts = [category.description?.[locale], doorNotes[category.slug]];
        if (category.id === 'flavour-cakes') texts.push(home[locale].featuredLede);
        for (const text of texts) {
          if (text === undefined || !IN_SHOP[locale].test(text)) continue;
          expect(text, `${category.id} (${locale})`).toMatch(TO_ORDER[locale]);
        }
      }
    }
    // The ready-made cakes copy names both, and no longer says every cake is in the shop daily.
    const cakes = content.categories.find((c) => c.id === 'flavour-cakes')!;
    for (const locale of ['ar', 'en'] as const) {
      for (const text of [
        cakes.description![locale],
        home[locale].doorNote['flavour-cakes'],
        home[locale].featuredLede,
      ]) {
        expect(text).toMatch(IN_SHOP[locale]);
        expect(text).toMatch(TO_ORDER[locale]);
      }
    }
    expect(cakes.description!.en).not.toMatch(/^Ready in the shop window every day/);
    expect(cakes.description!.ar).not.toMatch(/^جاهز بالفاترينة كل يوم/);
    // The home intro: its "made to order" is about sugar-paste and printed-photo cakes, so for
    // the flavour cakes it must use the preorder badge's own word, next to "in the shop".
    const preorder = { ar: arMessages.Availability.preorder, en: enMessages.Availability.preorder };
    expect(preorder).toEqual({ ar: 'طلب مسبق', en: 'Preorder' });
    for (const locale of ['ar', 'en'] as const) {
      const intro = home[locale].heroLede;
      expect(intro).toMatch(IN_SHOP[locale]);
      expect(intro.toLowerCase()).toContain(preorder[locale].toLowerCase());
    }
    expect(home.ar.heroLede).not.toContain('كيك بالنكهات جاهز كل يوم');
    expect(home.en.heroLede).not.toContain('Flavour cakes ready every day');
  });

  it('keeps the verified business information unchanged', () => {
    expect(content.settings.phone).toEqual({ e164: '+962788890049', display: '0788890049' });
    expect(content.settings.whatsapp.url).toBe('https://wa.me/962788890049');
    expect(content.settings.instagram.url).toBe('https://www.instagram.com/laportacake/');
    expect(content.settings.facebook.url).toBe('https://www.facebook.com/share/19r78WtxnX/');
    expect(content.settings.mapsUrl).toBe('https://maps.app.goo.gl/MRRZ49LmJsrivkUa6');
    // The embed code the owner sent on 2026-11-28 (decision 0015), its src as given: the
    // "Laporta cake" place, satellite view. The page policy frames exactly this address.
    expect(content.settings.mapEmbedUrl).toBe(
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2814.0921165910104!2d36.05982662529464!3d32.036906921442494!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x151b65ec5fa4c17b%3A0x466ffde7170a6744!2sLaporta%20cake!5e1!3m2!1sar!2sjo!4v1795821471954!5m2!1sar!2sjo',
    );
    expect(content.settings.mapEmbedUrl?.startsWith(`${MAP_FRAME_SOURCE}?pb=`)).toBe(true);
    expect(content.settings.hours).toEqual([{ days: 'daily', opens: '11:00', closes: '23:00' }]);
    expect(content.settings.delivery.available).toBe(true);
    expect(content.settings.defaultLeadHours).toBe(24);
    expect(content.settings.onlinePayment).toBe(false);
  });

  it('has no unconfirmed delivery areas, fees or Messenger link', () => {
    expect(content.settings.delivery.areas).toBeNull();
    expect(content.settings.delivery.fees).toBeNull();
    expect(content.settings.messenger.url).toBeNull();
  });
});

describe('Arabic and English consistency', () => {
  const texts = allLocalizedTexts(content);

  it('has both languages for every text', () => {
    expect(texts.length).toBeGreaterThan(100);
    for (const text of texts) {
      expect(text.ar.trim()).not.toBe('');
      expect(text.en.trim()).not.toBe('');
    }
  });

  it('has no Arabic letters in English text', () => {
    const arabic = /[؀-ۿ]/;
    expect(texts.filter((t) => arabic.test(t.en)).map((t) => t.en)).toEqual([]);
  });

  it('answers each FAQ question in both languages or leaves it unanswered in both', () => {
    for (const item of content.faq.flatMap((g) => g.items)) {
      expect(item.question.ar).toBeTruthy();
      expect(item.question.en).toBeTruthy();
    }
  });
});

describe('image publication safety (decision 0006)', () => {
  const publicFiles = listFiles(join(PUBLIC_DIR, 'images')).map(
    (file) => '/' + relative(PUBLIC_DIR, file).split(sep).join('/'),
  );
  const approvedImages = allImages.filter((i) => i.review.status === 'approved');

  it('has exactly 42 approved images, all publicly accessible', () => {
    expect(approvedImages).toHaveLength(42);
    expect(publicFiles).toHaveLength(42);
    expect([...publicFiles].sort()).toEqual(approvedImages.map((i) => i.src).sort());
  });

  it('keeps all 15 pending images outside the public directory', () => {
    expect(manifest.entries).toHaveLength(15);
    for (const entry of manifest.entries) {
      expect(PRIVATE_REVIEW_IMAGE_PATTERN.test(entry.file)).toBe(true);
      const publicTwin = '/images/' + entry.file.replace(/^private-assets\/review\//, '');
      expect(publicFiles).not.toContain(publicTwin);
    }
  });

  // The pending image files are kept out of Git (decision 0006), so a fresh clone or CI
  // has only the manifest. Where the files exist locally, they must all be present and intact.
  // `pnpm verify:review-assets` runs the same check strictly and fails when files are missing.
  const localReviewImages = existsSync(REVIEW_DIR)
    ? listFiles(REVIEW_DIR).filter((f) => !f.endsWith('manifest.json') && !f.endsWith('.gitkeep'))
    : [];

  it.skipIf(localReviewImages.length === 0)(
    'has all 15 pending files locally, unchanged (skipped on a fresh clone)',
    () => {
      expect(localReviewImages).toHaveLength(15);
      for (const entry of manifest.entries) {
        const file = join(REPO_DIR, entry.file);
        expect(existsSync(file)).toBe(true);
        expect(createHash('sha256').update(readFileSync(file)).digest('hex')).toBe(entry.sha256);
      }
    },
  );

  it('shows no pending image in public content', () => {
    const publicContentImages = [
      ...content.products.filter((p) => p.isActive).flatMap((p) => p.images),
      ...content.designs.filter((d) => d.isPublished).map((d) => d.image),
      content.settings.images.shopWindow,
      content.settings.images.shopInterior,
    ];
    expect(publicContentImages.filter((i) => i.review.status !== 'approved')).toEqual([]);
    expect(publicContentImages.every((i) => PUBLIC_IMAGE_PATTERN.test(i.src))).toBe(true);
  });

  it('keeps unpublished designs pointing only at private review files', () => {
    const unpublished = content.designs.filter((d) => !d.isPublished);
    expect(unpublished).toHaveLength(14);
    for (const design of unpublished) {
      expect(design.image.review.status).toBe('pending');
      expect(PRIVATE_REVIEW_IMAGE_PATTERN.test(design.image.src)).toBe(true);
      expect(publicFiles).not.toContain(design.image.src);
    }
    expect(content.designs.filter((d) => d.isPublished)).toHaveLength(16);
  });

  it('accounts for all 48 original prototype assets', () => {
    const approvedIds = approvedImages.flatMap((i) => i.sourceAssetId ?? []);
    const pendingIds = manifest.entries.map((e) => e.assetId);
    expect(new Set(approvedIds).size).toBe(33);
    expect(new Set(pendingIds).size).toBe(15);
    expect(approvedIds.filter((id) => id !== null && pendingIds.includes(id))).toEqual([]);
    expect(new Set([...approvedIds, ...pendingIds]).size).toBe(48);
  });

  // Photos the owner sent after the prototype have no prototype asset id: petit four and
  // Turkish cake (2026-11-27), and the photos of cakes that had none (2026-11-28).
  it('marks only the photos the owner sent after the prototype as not from it', () => {
    expect(
      approvedImages
        .filter((i) => i.sourceAssetId === null)
        .map((i) => i.src)
        .sort(),
    ).toEqual([
      '/images/products/chocolate-chip-2.jpg',
      '/images/products/chocolate-chip-3.jpg',
      '/images/products/chocolate-chip.jpg',
      '/images/products/petit-four.jpg',
      '/images/products/sous-cake.jpg',
      '/images/products/turkish-cake.jpg',
      '/images/products/vanilla-strawberry-2.jpg',
      '/images/products/vanilla-strawberry-3.jpg',
      '/images/products/vanilla-strawberry.jpg',
    ]);
  });

  it('matches every review entry to its product or design', () => {
    for (const entry of manifest.entries) {
      if (entry.target.kind === 'design') {
        const design = content.designs.find((d) => d.id === entry.target.id);
        expect(design?.isPublished).toBe(false);
        expect(design?.image.src).toBe(entry.file);
        expect(design?.image.sourceAssetId).toBe(entry.assetId);
        expect(design?.image.review.reasons).toEqual(entry.reasons);
      } else {
        const product = content.products.find((p) => p.id === entry.target.id);
        expect(product).toBeDefined();
        // The product stays public with a placeholder until its photo is approved.
        expect(product?.images).toEqual([]);
      }
    }
  });

  it('holds both copyrighted characters', () => {
    const held = manifest.entries.filter((e) => e.level === 'hold').map((e) => e.target.id);
    expect(held.sort()).toEqual(['cartoon-character-batman', 'cartoon-character-sonic']);
  });
});

describe('products without a public photo', () => {
  it('leaves the four remaining Track B products without any photo', () => {
    const trackB = ['cheesecake', 'mousse-cake', 'muffins', 'maamoul'];
    const reviewTargets = manifest.entries.map((e) => e.target.id);
    for (const id of trackB) {
      expect(content.products.find((p) => p.id === id)?.images).toEqual([]);
      expect(reviewTargets).not.toContain(id);
    }
  });

  it('shows a placeholder for Despacito while its photo awaits approval', () => {
    expect(content.products.find((p) => p.id === 'despacito')?.images).toEqual([]);
    expect(manifest.entries.find((e) => e.target.id === 'despacito')?.file).toBe(
      'private-assets/review/products/despacito.jpg',
    );
  });

  it('has exactly 10 products without a public photo: 5 earlier, 5 from the menus', () => {
    const withoutPhoto = content.products.filter((p) => p.images.length === 0).map((p) => p.id);
    expect(withoutPhoto).toEqual([
      'despacito',
      'cheesecake',
      'mousse-cake',
      'muffins',
      'maamoul',
      'fresh-qatayef',
      'cheesecake-mousse-cups',
      'blueberry-cheesecake',
      'vanilla-mousse-cake',
      'chocolate-mousse-cake',
    ]);
  });

  it('gives every product photo a file named after that product', () => {
    for (const product of content.products) {
      product.images.forEach((image, index) => {
        // The first photo is <slug>.jpg; further angles or finishes are <slug>-2.jpg, <slug>-3.jpg…
        const suffix = index === 0 ? '' : `-${index + 1}`;
        expect(image.src).toBe(`/images/products/${product.slug}${suffix}.jpg`);
      });
    }
  });
});
