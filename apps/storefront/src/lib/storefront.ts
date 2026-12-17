import 'server-only';

import type {
  Category,
  DecorationType,
  Design,
  FaqGroup,
  ImageRef,
  Occasion,
  Product,
  Repositories,
  StoreSettings,
} from '@la-porta/domain';

import {
  displayPriceJod,
  isPublicDesign,
  isPublicImage,
  isPublicProduct,
  primaryPublicImage,
} from './catalog';

/**
 * Data for the storefront pages, loaded through the repositories (decision 0004).
 *
 * Each loader takes the repositories as an argument, so tests can pass in-memory or
 * deliberately faulty repositories. Every result passes the visibility guards again:
 * inactive products and unpublished designs are dropped, and products keep only their
 * public photos, so a mistake in a data source cannot put a hidden record or a private
 * image path into page data.
 * Selection rules here are presentation choices, documented where they are made;
 * nothing is invented when data is missing (decision 0005).
 */

const SHELF_PRODUCT_COUNT = 4;
const FEATURED_DESIGN_COUNT = 4;
const HERO_DESIGN_COUNT = 3;
const HERO_PRODUCT_COUNT = 2;
const RELATED_PRODUCT_COUNT = 4;

export interface CategoryDoor {
  category: Category;
  /** A public photo from the category's products, if any. */
  image: ImageRef | undefined;
  /** How many public products the category has. */
  productCount: number;
}

/** A slide of the home page's photo slideshow: a design or a product, with its photo. */
export type HeroSlide = { kind: 'design'; design: Design } | { kind: 'product'; product: Product };

/** One shelf of the home page's shop window: a category's ready products with a photo. */
export interface Shelf {
  category: Category;
  products: Product[];
}

export interface DecorationExample {
  decoration: Exclude<DecorationType, 'cream'>;
  design: Design;
}

export interface HomeData {
  settings: StoreSettings;
  /** The photo slideshow that opens the page. */
  heroSlides: HeroSlide[];
  /** The shop window, one shelf per category that has something ready to show. */
  shelves: Shelf[];
  categories: Category[];
  featuredDesigns: Design[];
  occasions: Occasion[];
  decorationExamples: DecorationExample[];
  categoryDoors: CategoryDoor[];
}

/** A product with only its public photos. */
const toPublicProduct = (product: Product): Product => ({
  ...product,
  images: product.images.filter(isPublicImage),
});
/** Active products, each with only its public photos. */
const publicProducts = (products: Product[]) =>
  products.filter(isPublicProduct).map(toPublicProduct);
const publicDesigns = (designs: Design[]) => designs.filter(isPublicDesign);

export async function loadHome(repositories: Repositories): Promise<HomeData> {
  const { catalog, designs, site } = repositories;
  const [settings, categories, allProducts, allDesigns, occasions] = await Promise.all([
    site.getSettings(),
    catalog.listCategories(),
    catalog.listProducts(),
    designs.listDesigns(),
    designs.listOccasions(),
  ]);
  const products = publicProducts(allProducts);
  const visibleDesigns = publicDesigns(allDesigns);

  // The shop window: for each category, the first ready products with a photo, in the
  // shop's own order. A category with none gets no shelf (its door still leads to it).
  const shelves = categories
    .map((category) => ({
      category,
      products: products
        .filter(
          (p) =>
            p.categoryId === category.id &&
            p.availability === 'ready' &&
            primaryPublicImage(p) !== undefined,
        )
        .slice(0, SHELF_PRODUCT_COUNT),
    }))
    .filter((shelf) => shelf.products.length > 0);

  // The slideshow: designs and ready products, taking turns. It shows other cakes than the
  // rows below it (the designs row, the shelves) when there are enough to choose from.
  const featuredDesigns = visibleDesigns.slice(0, FEATURED_DESIGN_COUNT);
  const otherDesigns = visibleDesigns.slice(FEATURED_DESIGN_COUNT);
  const heroDesigns = (otherDesigns.length > 0 ? otherDesigns : featuredDesigns).slice(
    0,
    HERO_DESIGN_COUNT,
  );
  const onShelves = new Set(shelves.flatMap((shelf) => shelf.products.map((p) => p.id)));
  const readyWithPhoto = products.filter(
    (p) => p.availability === 'ready' && primaryPublicImage(p) !== undefined,
  );
  const offShelves = readyWithPhoto.filter((p) => !onShelves.has(p.id));
  const heroProducts = (offShelves.length > 0 ? offShelves : readyWithPhoto).slice(
    0,
    HERO_PRODUCT_COUNT,
  );
  const heroSlides: HeroSlide[] = [];
  for (let i = 0; i < Math.max(heroDesigns.length, heroProducts.length); i++) {
    const design = heroDesigns[i];
    const product = heroProducts[i];
    if (design) heroSlides.push({ kind: 'design', design });
    if (product) heroSlides.push({ kind: 'product', product });
  }

  const decorationExamples = (['sugar', 'print'] as const).flatMap((decoration) => {
    const design = visibleDesigns.find((d) => d.decoration === decoration);
    return design ? [{ decoration, design }] : [];
  });

  const categoryDoors = categories.map((category) => {
    const inCategory = products.filter((p) => p.categoryId === category.id);
    return {
      category,
      image: inCategory.map(primaryPublicImage).find((image) => image !== undefined),
      productCount: inCategory.length,
    };
  });

  return {
    settings,
    heroSlides,
    shelves,
    categories,
    featuredDesigns,
    occasions,
    decorationExamples,
    categoryDoors,
  };
}

export interface ShopData {
  categories: Category[];
  products: Product[];
}

export async function loadShop(repositories: Repositories): Promise<ShopData> {
  const [categories, products] = await Promise.all([
    repositories.catalog.listCategories(),
    repositories.catalog.listProducts(),
  ]);
  return { categories, products: publicProducts(products) };
}

export interface CategoryPageData {
  category: Category;
  categories: Category[];
  products: Product[];
  settings: StoreSettings;
}

/** Null for an unknown category: the page answers "not found". */
export async function loadCategoryPage(
  repositories: Repositories,
  slug: string,
): Promise<CategoryPageData | null> {
  const { catalog, site } = repositories;
  const [category, categories, settings] = await Promise.all([
    catalog.getCategoryBySlug(slug),
    catalog.listCategories(),
    site.getSettings(),
  ]);
  if (!category) return null;
  const products = await catalog.listProducts({ categorySlug: category.slug });
  return {
    category,
    categories,
    products: publicProducts(products).filter((p) => p.categoryId === category.id),
    settings,
  };
}

/** Notice needed for an item made to order, in whole days when it divides evenly. */
export type LeadTime = { days: number } | { hours: number };

export interface ProductPageData {
  /** The product, with only its public photos. */
  product: Product;
  category: Category | undefined;
  /** Public photos, main photo first. Empty means the page shows the placeholder. */
  images: ImageRef[];
  /** The confirmed price to show, or null for "Price on request" (decision 0005). */
  priceJod: number | null;
  /** Notice for an item made to order; null for any other availability. */
  leadTime: LeadTime | null;
  related: Product[];
  settings: StoreSettings;
}

/** Null for an unknown or inactive product: the page answers "not found". */
export async function loadProductPage(
  repositories: Repositories,
  slug: string,
): Promise<ProductPageData | null> {
  const { catalog, site } = repositories;
  const found = await catalog.getProductBySlug(slug);
  if (!found || !isPublicProduct(found)) return null;
  const product = toPublicProduct(found);

  const [categories, settings] = await Promise.all([catalog.listCategories(), site.getSettings()]);
  const category = categories.find((c) => c.id === product.categoryId);
  const related = category
    ? publicProducts(await catalog.listProducts({ categorySlug: category.slug }))
        .filter((p) => p.id !== product.id)
        .slice(0, RELATED_PRODUCT_COUNT)
    : [];

  return {
    product,
    category,
    images: product.images,
    priceJod: displayPriceJod(product),
    leadTime: leadTimeFor(product, settings),
    related,
    settings,
  };
}

/** Hours of notice for a product made to order: its own, or the store default. */
export function leadHours(product: Product, settings: StoreSettings): number {
  return product.prepLeadHours ?? settings.defaultLeadHours;
}

/** The notice to show for an item made to order; null for any other availability. */
export function leadTimeFor(product: Product, settings: StoreSettings): LeadTime | null {
  if (product.availability !== 'preorder') return null;
  const hours = leadHours(product, settings);
  return hours % 24 === 0 ? { days: hours / 24 } : { hours };
}

/** Slugs for static generation. */
export async function productSlugs(repositories: Repositories): Promise<string[]> {
  return publicProducts(await repositories.catalog.listProducts()).map((p) => p.slug);
}

export async function categorySlugs(repositories: Repositories): Promise<string[]> {
  return (await repositories.catalog.listCategories()).map((c) => c.slug);
}

const RELATED_DESIGN_COUNT = 4;

export interface GalleryData {
  designs: Design[];
  occasions: Occasion[];
}

/** The work gallery: every published design with a public photo. */
export async function loadGallery(repositories: Repositories): Promise<GalleryData> {
  const [designs, occasions] = await Promise.all([
    repositories.designs.listDesigns(),
    repositories.designs.listOccasions(),
  ]);
  return { designs: publicDesigns(designs), occasions };
}

export interface DesignPageData {
  design: Design;
  /** The occasions this design is tagged with, in the gallery's order. */
  occasions: Occasion[];
  /** All occasions, for the related designs' tags. */
  allOccasions: Occasion[];
  related: Design[];
}

/**
 * Related designs: the same decoration first, then designs sharing an occasion, each
 * group in the gallery's order. Published designs only.
 */
function relatedDesigns(design: Design, designs: readonly Design[]): Design[] {
  const others = designs.filter((d) => d.id !== design.id);
  const sameDecoration = others.filter((d) => d.decoration === design.decoration);
  const sharedOccasion = others.filter(
    (d) =>
      d.decoration !== design.decoration &&
      d.occasionIds.some((id) => design.occasionIds.includes(id)),
  );
  return [...sameDecoration, ...sharedOccasion].slice(0, RELATED_DESIGN_COUNT);
}

/** Null for an unknown or unpublished design: the page answers "not found". */
export async function loadDesignPage(
  repositories: Repositories,
  slug: string,
): Promise<DesignPageData | null> {
  const { designs } = repositories;
  const design = await designs.getDesignBySlug(slug);
  if (!design || !isPublicDesign(design)) return null;
  const [all, occasions] = await Promise.all([designs.listDesigns(), designs.listOccasions()]);
  return {
    design,
    occasions: occasions.filter((o) => design.occasionIds.includes(o.id)),
    allOccasions: occasions,
    related: relatedDesigns(design, publicDesigns(all)),
  };
}

/** Slugs of the published designs, for static generation. */
export async function designSlugs(repositories: Repositories): Promise<string[]> {
  return publicDesigns(await repositories.designs.listDesigns()).map((d) => d.slug);
}

export interface FaqPageData {
  /** Groups with at least one answered question; unanswered questions are left out. */
  groups: FaqGroup[];
  settings: StoreSettings;
}

/**
 * The ordering and FAQ page. Only answers stored in the content are shown: a question whose
 * answer is still null (not confirmed by the owner, decision 0005) is left out, and so is a
 * group left with no question.
 */
export async function loadFaqPage(repositories: Repositories): Promise<FaqPageData> {
  const [groups, settings] = await Promise.all([
    repositories.site.listFaq(),
    repositories.site.getSettings(),
  ]);
  return {
    groups: groups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => item.answer !== null),
      }))
      .filter((group) => group.items.length > 0),
    settings,
  };
}

export interface AboutPageData {
  settings: StoreSettings;
  categories: Category[];
}

/**
 * The About page: the store settings, whose `aboutIntro` the owner edits in the dashboard,
 * and the sections (docs/content-gaps.md, section 2).
 */
export async function loadAboutPage(repositories: Repositories): Promise<AboutPageData> {
  const [settings, categories] = await Promise.all([
    repositories.site.getSettings(),
    repositories.catalog.listCategories(),
  ]);
  return { settings, categories };
}

export interface ContactPageData {
  settings: StoreSettings;
}

/** The contact page: the verified store settings only. */
export async function loadContactPage(repositories: Repositories): Promise<ContactPageData> {
  return { settings: await repositories.site.getSettings() };
}
