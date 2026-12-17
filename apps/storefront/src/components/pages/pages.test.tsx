import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getRepositories } from '@/lib/data';
import { loadCategoryPage, loadHome, loadProductPage, loadShop } from '@/lib/storefront';
import { product } from '@/test/fixtures';
import { expectNothingPrivate } from '@/test/exposure';
import { setPathname } from '@/test/mock-navigation';
import {
  allClassNames,
  PHYSICAL_DIRECTION_CLASS,
  photoLinkHref,
  renderWithLocale,
} from '@/test/render';

import { CategoryView, HomeView, ProductView, ShopView } from './index';

vi.mock('@/i18n/navigation', () => import('@/test/mock-navigation'));

const repositories = getRepositories();
const [home, shop, flavourCakes, sweets, kitkat, cheesecake, despacito, oreo, petitFour] =
  await Promise.all([
    loadHome(repositories),
    loadShop(repositories),
    loadCategoryPage(repositories, 'flavour-cakes'),
    loadCategoryPage(repositories, 'sweets'),
    loadProductPage(repositories, 'kitkat-cake'),
    loadProductPage(repositories, 'cheesecake'),
    loadProductPage(repositories, 'despacito'),
    loadProductPage(repositories, 'oreo-cake'),
    loadProductPage(repositories, 'petit-four'),
  ]);
if (!flavourCakes || !sweets || !kitkat || !cheesecake || !despacito || !oreo || !petitFour) {
  throw new Error('Real content is missing an expected page.');
}

const headings = (level: number) =>
  screen.getAllByRole('heading', { level }).map((h) => h.textContent);

beforeEach(() => setPathname('/'));

describe('HomeView', () => {
  it('has one h1, the hero, and the sections in order (Arabic)', () => {
    renderWithLocale(<HomeView data={home} />, 'ar');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(headings(1)).toEqual(['كيك يومي بالفاترينة، وتصاميم بتنعمل لمناسبتك']);
    expect(headings(2)).toEqual([
      'من وين تبدأ',
      'من الفاترينة',
      'كيك العزايم والأعراس',
      'اختار حسب مناسبتك',
      'قوالب سكر أو قوالب صور',
      'زورونا بالرصيفة',
    ]);
  });

  it('opens with a slideshow of designs and products, and keeps the headline for screen readers', () => {
    renderWithLocale(<HomeView data={home} />, 'en');
    expect(headings(1)).toEqual([
      'Fresh cakes in the shop every day, and designs made for your occasion',
    ]);
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('sr-only');
    const slideshow = screen.getByRole('region', { name: 'Photos of our cakes' });
    const slides = within(slideshow).getAllByRole('group', { hidden: true });
    expect(slides).toHaveLength(home.heroSlides.length);
    // The first slide is a design: its card names the occasions and opens the design.
    const first = home.heroSlides[0]!;
    if (first.kind !== 'design') throw new Error('Expected a design first.');
    const link = within(slides[0]!).getByRole('link');
    expect(link).toHaveAttribute('href', `/current/our-work/${first.design.slug}`);
    expect(link).toHaveTextContent(first.design.title.en);
    expect(link).toHaveTextContent('See the design');
    // The second is a product with its menu price.
    const second = home.heroSlides[1]!;
    if (second.kind !== 'product') throw new Error('Expected a product second.');
    const product = within(slides[1]!).getByRole('link', { hidden: true });
    expect(product).toHaveAttribute('href', `/current/products/${second.product.slug}`);
    expect(product).toHaveTextContent(/JOD\s?\d/);
  });

  it('orders a cake for an occasion on WhatsApp, with a prepared message', () => {
    renderWithLocale(<HomeView data={home} />, 'en');
    const occasion = screen.getByRole('link', { name: 'Order a cake for your occasion' });
    expect(new URL(occasion.getAttribute('href')!).searchParams.get('text')).toBe(
      'Hello La Porta, I’d like to order a cake for an occasion.',
    );
  });

  it('shows a shelf of ready products per section, with prices and a link to all', () => {
    const { container } = renderWithLocale(<HomeView data={home} />, 'en');
    const featured = screen
      .getByRole('heading', { name: 'From the shop window' })
      .closest('section')!;
    // Only what is in the shop is featured; the lede says the rest is made to order.
    expect(featured).toHaveTextContent(
      'These are in the shop as of our last update. We make other things to order.',
    );
    const shelves = within(featured).getAllByRole('region');
    expect(shelves.map((shelf) => within(shelf).getAllByRole('heading')[0]?.textContent)).toEqual([
      'Ready-made cakes',
      'Sweets',
    ]);
    for (const [shelf, slug] of [
      [shelves[0]!, 'flavour-cakes'],
      [shelves[1]!, 'sweets'],
    ] as const) {
      const cards = within(shelf)
        .getAllByRole('link')
        .filter((a) => a.hasAttribute('data-product'));
      expect(cards).toHaveLength(4);
      // No category line on the cards (owner, 2026-12-04): availability, then price.
      for (const card of cards) expect(card).toHaveAccessibleDescription(/^Ready /);
      expect(within(shelf).getByRole('link', { name: /^See all/ })).toHaveAttribute(
        'href',
        `/current/shop/${slug}`,
      );
    }
    expect(within(shelves[0]!).getAllByRole('link')[1]).toHaveAccessibleDescription(
      /JOD\s10, serves 12$/,
    );
    // Screen readers hear which section each "See all" opens.
    expect(within(shelves[1]!).getByRole('link', { name: 'See all: Sweets' })).toBeInTheDocument();
    expectNothingPrivate(container);
  });

  it('features published designs only', () => {
    const { container } = renderWithLocale(<HomeView data={home} />, 'ar');
    expect(container.querySelectorAll('[data-design]')).toHaveLength(4);
    expectNothingPrivate(container);
  });

  it('links each category door to its page, with how many items it has', () => {
    renderWithLocale(<HomeView data={home} />, 'ar');
    const doors = screen.getByRole('heading', { name: 'من وين تبدأ' }).closest('section')!;
    const links = within(doors).getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/current/shop/flavour-cakes',
      '/current/shop/sweets',
    ]);
    expect(links[0]).toHaveTextContent('15 صنفًا');
    expect(links[1]).toHaveTextContent('14 صنفًا');
    // The ready-made cakes door no longer says every cake is ready every day.
    expect(doors).toHaveTextContent('جاهز بالفاترينة أو على الطلب، وسعره ثابت');
    expect(doors).not.toHaveTextContent('جاهز كل يوم');
  });

  it('shows the verified visit details, with Western digits', () => {
    renderWithLocale(<HomeView data={home} />, 'ar');
    const visit = screen.getByRole('heading', { name: 'زورونا بالرصيفة' }).closest('section')!;
    expect(visit).toHaveTextContent(home.settings.address.ar);
    expect(visit).toHaveTextContent('ساعات العمل: يوميًا من 11 ص إلى 11 م');
    expect(
      within(visit).getByRole('link', { name: 'افتح الموقع في خرائط Google' }),
    ).toHaveAttribute('href', home.settings.mapsUrl);
    expect(visit.textContent).not.toMatch(/[٠-٩]/);
    // The number calls the shop; WhatsApp has its own link.
    expect(within(visit).getByRole('link', { name: '0788890049' })).toHaveAttribute(
      'href',
      'tel:+962788890049',
    );
    expect(within(visit).getByRole('link', { name: 'اطلب عبر واتساب' })).toHaveAttribute(
      'href',
      'https://wa.me/962788890049',
    );
  });

  it('describes every photo with its approved alt text, or hides decorative ones', () => {
    const { container } = renderWithLocale(<HomeView data={home} />, 'en');
    for (const img of container.querySelectorAll('img')) {
      expect(img.hasAttribute('alt')).toBe(true);
    }
    expect(
      screen.getByRole('img', { name: home.settings.images.shopWindow.alt.en }),
    ).toBeInTheDocument();
  });

  it('opens a page from every photo (the owner, 2026-12-17)', () => {
    const { container } = renderWithLocale(<HomeView data={home} />, 'ar');
    const photos = [...container.querySelectorAll('main img')];
    expect(photos.length).toBeGreaterThan(10);
    const dead = photos.filter((img) => photoLinkHref(img) === null).map((img) => img.outerHTML);
    expect(dead).toEqual([]);
  });

  it('links the decoration photos to their designs and the shop-window photo to our work', () => {
    renderWithLocale(<HomeView data={home} />, 'en');
    const decor = screen
      .getByRole('heading', { name: 'Sugar paste or printed photo' })
      .closest('section')!;
    for (const { design } of home.decorationExamples) {
      // One link per example: the photo, named by its text (the design's title).
      expect(within(decor).getByRole('link', { name: design.image.alt.en })).toHaveAttribute(
        'href',
        `/current/our-work/${design.slug}`,
      );
    }
    expect(within(decor).getAllByRole('link')).toHaveLength(home.decorationExamples.length);
    const occasion = screen
      .getByRole('heading', { name: 'Cakes for gatherings and weddings' })
      .closest('section')!;
    // The photo's own text, then where it goes.
    expect(
      within(occasion).getByRole('link', { name: /See occasion cakes in our work$/ }),
    ).toHaveAttribute('href', '/current/our-work');
  });
});

describe('ShopView', () => {
  it('lists all 29 public products, with search and filters', async () => {
    const user = userEvent.setup();
    const { container } = renderWithLocale(<ShopView data={shop} />, 'ar');
    expect(headings(1)).toEqual(['المتجر']);
    expect(container.querySelectorAll('[data-product]')).toHaveLength(29);
    await user.type(screen.getByRole('searchbox', { name: 'ابحث في الأصناف' }), 'لوتس');
    expect(
      [...container.querySelectorAll('[data-product]')].map((el) =>
        el.getAttribute('data-product'),
      ),
    ).toEqual(['lotus-cake']);
    expect(screen.getByRole('radiogroup', { name: 'تصفية حسب القسم' })).toBeInTheDocument();
    expectNothingPrivate(container);
  });

  it('ends with the product list: no availability legend (it is on the FAQ page)', () => {
    const { container } = renderWithLocale(<ShopView data={shop} />, 'en');
    expect(screen.queryByRole('group', { name: 'What the availability labels mean' })).toBeNull();
    expect(container).not.toHaveTextContent('In the shop today, as of our last update');
    // The badges on the cards stay.
    expect(container.querySelectorAll('[data-availability]').length).toBeGreaterThan(0);
  });
});

describe('CategoryView', () => {
  it('shows only this category, with breadcrumbs and section links (ready-made cakes)', () => {
    setPathname('/shop/flavour-cakes');
    const { container } = renderWithLocale(<CategoryView data={flavourCakes} />, 'en');
    expect(headings(1)).toEqual(['Ready-made cakes']);
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(
      within(crumbs)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/current', '/current/shop']);
    expect(within(crumbs).getByText('Ready-made cakes')).toHaveAttribute('aria-current', 'page');
    const sections = screen.getByRole('navigation', { name: 'Shop sections' });
    expect(within(sections).getByRole('link', { current: 'page' })).toHaveTextContent(
      'Ready-made cakes',
    );
    // 12 cakes from the prototype (3 of them menu cakes; strawberry-and-oreo hidden by the
    // owner on 2026-12-03), 3 more from the owner's menu, and
    // the cheesecake.
    expect(container.querySelectorAll('[data-product]')).toHaveLength(15);
    // Some are in the shop and some made to order, and the description says both.
    const status = (s: string) => container.querySelectorAll(`[data-availability="${s}"]`).length;
    expect([status('ready'), status('preorder')]).toEqual([14, 1]);
    expect(container).toHaveTextContent(
      'Some are ready in the shop window every day and some we make to order, all at a fixed price.',
    );
    // One category: the section chips are left out, search stays.
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
    expectNothingPrivate(container);
  });

  it('groups sweets by availability (menu layout)', () => {
    const { container } = renderWithLocale(<CategoryView data={sweets} />, 'ar');
    expect(headings(2)).toEqual(['بالفاترينة', 'على الطلب', 'موسمي']);
    expect(container.querySelectorAll('[data-product]')).toHaveLength(14);
    const inShop = screen.getByRole('heading', { name: 'بالفاترينة' }).closest('section')!;
    expect(
      within(inShop)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual([
      'ريفاني بالبرتقال',
      'ديسباسيتو',
      'قطع ريد فيلفيت',
      'قطع شوكولاتة',
      'بيتي فور',
      'كيكة تركية (تريليتشا)',
      'قطايف طازجة',
      'كاسات تشيز كيك / موس',
      'تشيز كيك توت أزرق',
      'موس كيك فانيلا',
      'موس كيك شوكولاتة',
    ]);
    const preorder = screen.getByRole('heading', { name: 'على الطلب' }).closest('section')!;
    // The cheesecake is now a cake template (ready-made cakes), still made to order.
    expect(
      within(preorder)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['كيك موس', 'مافن']);
    // The whole page is one category: the cards don't repeat its name.
    for (const card of container.querySelectorAll('[data-product]')) {
      expect(card).not.toHaveTextContent('حلويات');
    }
    expectNothingPrivate(container);
  });

  it('does not repeat the category name on cards in the grid layout either', () => {
    const { container } = renderWithLocale(<CategoryView data={flavourCakes} />, 'en');
    for (const card of container.querySelectorAll('[data-product]')) {
      expect(card).not.toHaveTextContent('Ready-made cakes');
    }
    const card = (slug: string) => container.querySelector(`[data-product="${slug}"]`)!;
    expect(card('kitkat-cake')).toHaveAccessibleDescription(/^Ready JOD\s10, serves 12$/);
    expect(card('oreo-cake')).toHaveAccessibleDescription(
      /^Ready JOD\s6, serves 8 JOD\s7, serves 10$/,
    );
    expect(card('sous-cake')).toHaveAccessibleDescription(/^Ready JOD\s9, serves 12$/);
    // The owner's price for the whole cake, servings not given.
    expect(card('caramel-cake')).toHaveAccessibleDescription(/^Ready JOD\s6, serves 8$/);
    // A menu cake on the shop's own photographed cake: in the shop, at the menu's price.
    expect(card('chocolate-and-strawberry')).toHaveAccessibleDescription(
      /^Ready JOD\s9, serves 12$/,
    );
    expect(card('chocolate-and-strawberry')).toHaveTextContent('Chocolate with Nutella');
    expect(card('berry-cake')).toHaveAccessibleDescription(/^Ready Price on request$/);
  });

  it('asks about the category on WhatsApp with an encoded message', () => {
    renderWithLocale(<CategoryView data={sweets} />, 'en');
    const ask = screen.getByRole('link', { name: 'Ask us on WhatsApp' });
    const url = new URL(ask.getAttribute('href')!);
    expect(url.host).toBe('wa.me');
    expect(url.searchParams.get('text')).toBe('Hello La Porta, I’d like to ask about Sweets.');
  });
});

describe('ProductView', () => {
  it('shows the name, category, availability, description and the menu price', () => {
    const { container } = renderWithLocale(<ProductView data={kitkat} />, 'ar');
    expect(headings(1)).toEqual(['كيكة كيت كات']);
    const crumbs = screen.getByRole('navigation', { name: 'مسار الصفحة' });
    expect(
      within(crumbs)
        .getAllByRole('listitem')
        .map((li) => li.textContent?.replace('/', '')),
    ).toEqual(['الرئيسية', 'المتجر', 'قوالب جاهزة', 'كيكة كيت كات']);
    expect(container).toHaveTextContent(kitkat.product.description!.ar);
    expect(container).toHaveTextContent('جاهز');
    // One size: a single price box with the servings, no table and no "on request" note.
    expect(screen.queryByRole('table')).toBeNull();
    const box = screen.getByText('السعر', { selector: 'span' }).parentElement!;
    expect(box.querySelector('[data-price="confirmed"]')).toHaveTextContent(/^\W*10 د\.أ\./);
    expect(box).toHaveTextContent('يكفي 12 شخص');
    expect(box).not.toHaveTextContent('يظهر السعر هنا بعد تأكيده من المحل');
    expect(screen.getByRole('img', { name: kitkat.product.images[0]!.alt.ar })).toBeInTheDocument();
    expectNothingPrivate(container);
  });

  it('offers a cake in two sizes by the people each serves (both languages)', () => {
    const options = () =>
      within(screen.getByRole('group'))
        .getAllByRole('radio')
        .map((r) =>
          r
            .closest('label')
            ?.textContent?.replace(/[\u200e\u200f]/g, '')
            .replace(/\s+/g, ' ')
            .trim(),
        );
    const { unmount } = renderWithLocale(<ProductView data={oreo} />, 'ar');
    expect(screen.getByRole('group', { name: 'الأحجام' })).toBeInTheDocument();
    expect(options()).toEqual(['8 أشخاص6 د.أ.', '10 أشخاص7 د.أ.']);
    expect(screen.queryByRole('table')).toBeNull();
    unmount();
    renderWithLocale(<ProductView data={oreo} />, 'en');
    expect(options()).toEqual(['8 peopleJOD 6', '10 peopleJOD 7']);
    expect(screen.queryByText(/The price shows here once/)).toBeNull();
  });

  it('adds the chosen size and its price to the WhatsApp message', async () => {
    const user = userEvent.setup();
    const message = () => {
      const order = screen.getByRole('link', { name: 'اطلب عبر واتساب' });
      return new URL(order.getAttribute('href')!).searchParams
        .get('text')
        ?.replace(/[\u200e\u200f]/g, '');
    };
    renderWithLocale(<ProductView data={oreo} />, 'ar');
    // No size chosen yet: the message names the product only.
    expect(message()).toBe('مرحبا لابورتا، بدي أطلب: كيكة أوريو');
    await user.click(screen.getByRole('radio', { name: /10 أشخاص/ }));
    expect(screen.getByRole('radio', { name: /10 أشخاص/ })).toBeChecked();
    expect(message()).toBe('مرحبا لابورتا، بدي أطلب: كيكة أوريو، الحجم: 10 أشخاص، السعر: 7 د.أ.');
  });

  it('shows the unit a price buys (both languages)', () => {
    const { unmount } = renderWithLocale(<ProductView data={petitFour} />, 'ar');
    const price = () =>
      screen
        .getByText(/^(السعر|Price)$/, { selector: 'span' })
        .parentElement!.querySelector('[data-price]')
        ?.textContent?.replace(/[\u200e\u200f]/g, '')
        .replace(/\s+/g, ' ');
    expect(price()).toBe('7 د.أ. للكيلو');
    unmount();
    renderWithLocale(<ProductView data={petitFour} />, 'en');
    expect(price()).toBe('JOD 7 per kg');
  });

  it('orders on WhatsApp with the localized product name, safely encoded', () => {
    for (const locale of ['ar', 'en'] as const) {
      const { unmount } = renderWithLocale(<ProductView data={kitkat} />, locale);
      const order = screen
        .getAllByRole('link')
        .find((a) => a.getAttribute('href')?.startsWith('https://wa.me/'))!;
      const url = new URL(order.getAttribute('href')!);
      expect(url.pathname).toBe('/962788890049');
      expect(url.searchParams.get('text')).toBe(
        locale === 'ar'
          ? 'مرحبا لابورتا، بدي أطلب: كيكة كيت كات'
          : 'Hello La Porta, I’d like to order: KitKat cake',
      );
      unmount();
    }
  });

  it('shows the lead time for items made to order, and not for ready ones', () => {
    const { unmount } = renderWithLocale(<ProductView data={cheesecake} />, 'ar');
    expect(screen.getByText('احجزه قبل يوم على الأقل.')).toBeInTheDocument();
    // Said once: the general preorder note is left out when the lead time is shown.
    expect(screen.queryByText('يحتاج حجز قبل موعد الاستلام بيوم على الأقل')).toBeNull();
    expect(screen.getByText('طلب مسبق')).toBeInTheDocument();
    unmount();
    renderWithLocale(<ProductView data={kitkat} />, 'en');
    expect(screen.queryByText(/Order at least/)).toBeNull();
  });

  it('shows the placeholder for a product without an approved photo', () => {
    const { container } = renderWithLocale(<ProductView data={despacito} />, 'en');
    expect(screen.getByRole('img', { name: 'Despacito: No photo yet' })).toBeInTheDocument();
    // Its own gallery has no photo; the related products below may have theirs.
    const related = screen
      .getByRole('heading', { name: 'You might also like' })
      .closest('section')!;
    const ownImages = [...container.querySelectorAll('main img')].filter(
      (img) => !related.contains(img),
    );
    expect(ownImages).toEqual([]);
  });

  it('shows a small photo big when it is pressed (products with several photos)', async () => {
    const user = userEvent.setup();
    const strawberry = await loadProductPage(repositories, 'vanilla-strawberry');
    const photos = strawberry!.images;
    expect(photos.length).toBeGreaterThan(1);
    renderWithLocale(<ProductView data={strawberry!} />, 'en');
    const row = screen.getByRole('list', { name: `Photos of ${strawberry!.product.name.en}` });
    const buttons = within(row).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(photos.map((_, i) => `Show photo ${i + 1}`));
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('img', { name: photos[0]!.alt.en })).toBeInTheDocument();

    await user.click(buttons[1]!);
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false');
    const big = screen.getByRole('img', { name: photos[1]!.alt.en });
    expect(big.getAttribute('src')).toContain(encodeURIComponent(photos[1]!.src));
  });

  it('has nothing to press for a single photo', () => {
    renderWithLocale(<ProductView data={kitkat} />, 'en');
    expect(screen.queryByRole('button', { name: /Show photo/ })).toBeNull();
  });

  it('lists related products from the same category', () => {
    renderWithLocale(<ProductView data={kitkat} />, 'en');
    const related = screen
      .getByRole('heading', { name: 'You might also like' })
      .closest('section')!;
    const cards = within(related)
      .getAllByRole('link')
      .filter((a) => a.hasAttribute('data-product'));
    expect(cards).toHaveLength(4);
    expect(cards.map((c) => c.getAttribute('data-product'))).not.toContain('kitkat-cake');
  });

  it('shows sizes, servings and confirmed prices only when recorded', () => {
    const withSizes = {
      ...kitkat,
      product: product({
        variants: [
          {
            id: 's',
            label: { ar: 'صغير', en: 'Small' },
            servings: 6,
            priceJod: 12.5,
            unit: null,
            source: 'owner',
            isDefault: true,
          },
          {
            id: 'l',
            label: { ar: 'كبير', en: 'Large' },
            servings: null,
            priceJod: null,
            unit: null,
            source: null,
            isDefault: false,
          },
        ],
      }),
    };
    renderWithLocale(<ProductView data={withSizes} />, 'en');
    const sizes = screen.getByRole('group', { name: 'Sizes' });
    expect(
      within(sizes)
        .getAllByRole('radio')
        // Intl separates "JOD" and the amount with a no-break space.
        .map((r) => r.closest('label')?.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual(['Small6 peopleJOD 12.50', 'LargePrice on request']);
    // The choices carry the prices: no separate price box that could contradict it,
    // and the note explains the size still on request.
    expect(screen.queryByText('Price', { selector: 'span' })).toBeNull();
    expect(screen.getAllByText(/The price shows here once/)).toHaveLength(1);
  });

  it('shows one price box when there are no sizes', () => {
    const noSizes = { ...kitkat, product: product({ variants: [] }), priceJod: null };
    renderWithLocale(<ProductView data={noSizes} />, 'en');
    expect(screen.queryByRole('table')).toBeNull();
    const box = screen.getByText('Price', { selector: 'span' }).parentElement!;
    expect(box).toHaveTextContent('Price on request');
    expect(box).toHaveTextContent('The price shows here once the shop confirms it');
  });

  it('shows the hours when the lead time is not whole days', () => {
    // The loader prepares the lead time (see storefront.test.ts); the view only shows it.
    const custom = { ...cheesecake, leadTime: { hours: 36 } };
    renderWithLocale(<ProductView data={custom} />, 'en');
    expect(screen.getByText('Order at least 36 hours ahead.')).toBeInTheDocument();
  });
});

describe('page views and direction', () => {
  it.each(['ar', 'en'] as const)('use only logical direction classes (%s)', (locale) => {
    for (const view of [
      <HomeView key="h" data={home} />,
      <ShopView key="s" data={shop} />,
      <CategoryView key="c" data={sweets} />,
      <ProductView key="p" data={kitkat} />,
    ]) {
      const { container, unmount } = renderWithLocale(view, locale);
      expect(allClassNames(container).filter((c) => PHYSICAL_DIRECTION_CLASS.test(c))).toEqual([]);
      unmount();
    }
  });
});
