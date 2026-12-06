import { screen, within } from '@testing-library/react';

import type { FaqGroup, Repositories } from '@la-porta/domain';

import { getRepositories } from '@/lib/data';
import { loadAboutPage, loadContactPage, loadFaqPage } from '@/lib/storefront';
import { settings } from '@/test/fixtures';
import { setPathname } from '@/test/mock-navigation';
import { allClassNames, PHYSICAL_DIRECTION_CLASS, renderWithLocale } from '@/test/render';

import { AboutView, ContactView, FaqView } from './index';

vi.mock('@/i18n/navigation', () => import('@/test/mock-navigation'));

const real = getRepositories();
const [faq, contact, about] = await Promise.all([
  loadFaqPage(real),
  loadContactPage(real),
  loadAboutPage(real),
]);

beforeEach(() => setPathname('/'));

const question = (id: string, answer: string | null) => ({
  id,
  question: { ar: `سؤال ${id}`, en: `Question ${id}` },
  answer: answer === null ? null : { ar: `جواب ${answer}`, en: `Answer ${answer}` },
});

describe('loadFaqPage', () => {
  it('keeps answered questions only, and drops groups left empty', async () => {
    const groups: FaqGroup[] = [
      {
        id: 'mixed',
        title: { ar: 'مختلط', en: 'Mixed' },
        items: [question('one', 'one'), question('two', null)],
      },
      { id: 'empty', title: { ar: 'فاضي', en: 'Empty' }, items: [question('three', null)] },
    ];
    const source: Repositories = {
      ...real,
      site: { getSettings: async () => settings, listFaq: async () => groups },
    };
    const data = await loadFaqPage(source);
    expect(data.groups.map((g) => g.id)).toEqual(['mixed']);
    expect(data.groups[0]?.items.map((i) => i.id)).toEqual(['one']);
  });

  it('with the real content: 12 answered questions in 4 groups', () => {
    expect(faq.groups.map((g) => [g.id, g.items.map((i) => i.id)])).toEqual([
      ['preorders', ['how-far-ahead', 'same-day', 'cancel-or-change']],
      ['availability', ['ready-guaranteed', 'seasonal']],
      ['custom-orders', ['sugar-vs-print', 'like-a-photo', 'reference-photo', 'allergies']],
      ['payment-and-pickup', ['pay-online', 'how-to-pay', 'delivery']],
    ]);
    expect(faq.groups.flatMap((g) => g.items).every((i) => i.answer !== null)).toBe(true);
  });
});

describe('FaqView', () => {
  it('shows the steps, the labels and the answered questions (Arabic)', () => {
    const { container } = renderWithLocale(<FaqView data={faq} />, 'ar');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('الطلب والأسئلة الشائعة');
    const steps = within(screen.getByRole('region', { name: 'كيف يتم الطلب' })).getAllByRole(
      'listitem',
    );
    expect(steps).toHaveLength(4);
    expect(screen.getByRole('group', { name: 'معنى حالات التوفر' })).toBeInTheDocument();
    expect(container.querySelectorAll('details')).toHaveLength(12);
    expect(container).toHaveTextContent('قبل يوم على الأقل');
  });

  it('answers changes, allergies, payment and photos by sending to WhatsApp, with no policy (English)', () => {
    const { container } = renderWithLocale(<FaqView data={faq} />, 'en');
    const answers = new Map(
      [...container.querySelectorAll('details')].map((d) => [
        d.querySelector('summary span')?.textContent,
        d.querySelector('p')?.textContent,
      ]),
    );
    for (const question of [
      'Can I cancel or change my order?',
      'Do you make cakes for specific allergies?',
      'How do I pay?',
      'How do I send a reference image?',
    ]) {
      expect(answers.get(question)).toMatch(/WhatsApp/);
    }
    // No channel the order form does not open, no deadlines, fees, payment methods or
    // allergy promises the owner has not given.
    expect(container).not.toHaveTextContent(
      /Messenger|xx|hours? before|refund|deposit|cash|CliQ|card|gluten|nut-free|allergy-free/i,
    );
  });

  it('works without JavaScript: questions are native disclosure elements', () => {
    const { container } = renderWithLocale(<FaqView data={faq} />, 'en');
    const first = container.querySelector('details');
    expect(first?.querySelector('summary')).toHaveTextContent('How far ahead should I order?');
    expect(first).toHaveTextContent('At least a day ahead');
  });

  it('ends with a WhatsApp question to the shop', () => {
    renderWithLocale(<FaqView data={faq} />, 'en');
    expect(screen.getByRole('link', { name: 'Ask us on WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/962788890049',
    );
  });
});

describe('ContactView', () => {
  it('lists every verified channel with what it reaches (Arabic)', () => {
    renderWithLocale(<ContactView data={contact} />, 'ar');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('تواصل معنا');
    const channels = within(screen.getByRole('region', { name: 'طرق التواصل' }));
    expect(channels.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'واتساب',
      'هاتف',
      'إنستغرام',
      'فيسبوك',
    ]);
    expect(channels.getByRole('link', { name: 'اتصل' })).toHaveAttribute(
      'href',
      'tel:+962788890049',
    );
    expect(channels.getByRole('link', { name: /افتح المحادثة/ })).toHaveAttribute(
      'href',
      'https://wa.me/962788890049',
    );
    expect(channels.getAllByText('0788890049')).toHaveLength(2);
  });

  it('shows the address, map link, hours and delivery (English)', () => {
    const { container } = renderWithLocale(<ContactView data={contact} />, 'en');
    expect(container).toHaveTextContent('Al-Tatweer Al-Hadari, Russeifa, Zarqa, Jordan');
    expect(screen.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute(
      'href',
      'https://maps.app.goo.gl/MRRZ49LmJsrivkUa6',
    );
    expect(container).toHaveTextContent(/11 AM to 11 PM/);
    expect(container).toHaveTextContent('Delivery is available.');
    expect(container).not.toHaveTextContent(/fee|xx|reply/i);
  });

  it.each([
    ['ar', 'خريطة موقع لابورتا كيك'],
    ['en', 'Map of La Porta Cake’s location'],
  ] as const)('shows the shop’s Google map, sandboxed and lazy-loaded (%s)', (locale, title) => {
    const { container } = renderWithLocale(<ContactView data={contact} />, locale);
    expect(container.querySelectorAll('iframe')).toHaveLength(1);
    const map = screen.getByTitle(title);
    expect(map.tagName).toBe('IFRAME');
    expect(map).toHaveAttribute('src', contact.settings.mapEmbedUrl);
    expect(map).toHaveAttribute('loading', 'lazy');
    expect(map).toHaveAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    expect(map).toHaveAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    );
    // Below the address, hours and delivery, across the whole row.
    expect(map.closest('section')).toBe(screen.getByRole('region', { name: /Visit|زورونا/ }));
  });

  it('shows the map link alone when there is no embed address', () => {
    const { container } = renderWithLocale(
      <ContactView data={{ settings: { ...settings, mapEmbedUrl: null } }} />,
      'en',
    );
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.getByRole('link', { name: 'Open in Google Maps' })).toBeInTheDocument();
  });

  it('adds Messenger only once its link is known', () => {
    const { unmount } = renderWithLocale(<ContactView data={contact} />, 'en');
    expect(screen.queryByRole('heading', { name: 'Messenger' })).toBeNull();
    unmount();
    renderWithLocale(
      <ContactView
        data={{ settings: { ...settings, messenger: { url: 'https://m.me/laportacake' } } }}
      />,
      'en',
    );
    expect(screen.getByRole('heading', { name: 'Messenger' })).toBeInTheDocument();
  });
});

describe('AboutView (confirmed facts only)', () => {
  it('says what and where the shop is, with the shop photo (Arabic)', () => {
    const { container } = renderWithLocale(<AboutView data={about} />, 'ar');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('من نحن');
    expect(container).toHaveTextContent('لابورتا كيك محل كيك وحلويات بالرصيفة، الزرقاء.');
    expect(
      screen.getByRole('img', { name: about.settings.images.shopInterior.alt.ar }),
    ).toBeInTheDocument();
  });

  it('lists what the shop makes, each linking to its page, with the sections own text (English)', () => {
    renderWithLocale(<AboutView data={about} />, 'en');
    const make = screen.getByRole('region', { name: 'What we make' });
    expect(
      within(make)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual([
      '/current/shop/flavour-cakes',
      '/current/shop/sweets',
      '/current/custom-order',
      '/current/our-work',
    ]);
    for (const category of about.categories) {
      expect(make).toHaveTextContent(category.description!.en);
    }
  });

  it('explains ordering and the visit, from the store settings', () => {
    const { container } = renderWithLocale(<AboutView data={about} />, 'en');
    expect(screen.getByRole('link', { name: 'Order on WhatsApp' })).toHaveAttribute(
      'href',
      about.settings.whatsapp.url,
    );
    expect(container).toHaveTextContent('There is no payment on the site.');
    expect(container).toHaveTextContent(about.settings.address.en);
    expect(container).toHaveTextContent(/11 AM to 11 PM/);
    expect(screen.getByRole('link', { name: 'All the ways to reach us' })).toHaveAttribute(
      'href',
      '/current/contact',
    );
  });

  it('shows the intro from the store settings, which the dashboard edits', () => {
    const aboutIntro = { ar: 'سطر أول\nسطر ثاني', en: 'First line\nSecond line' };
    renderWithLocale(
      <AboutView data={{ ...about, settings: { ...about.settings, aboutIntro } }} />,
      'en',
    );
    const header = screen.getByRole('heading', { level: 1 }).parentElement!;
    const intro = within(header).getByText(/First line/);
    expect(intro.textContent).toBe('First line\nSecond line');
    // Line breaks the owner types show as line breaks.
    expect(intro).toHaveClass('whitespace-pre-line');
    expect(header).not.toHaveTextContent('La Porta Cake is a cake and dessert shop');
  });

  it('makes no claims the owner has not confirmed (no history, years or superlatives)', () => {
    for (const locale of ['ar', 'en'] as const) {
      const { container, unmount } = renderWithLocale(<AboutView data={about} />, locale);
      expect(container).not.toHaveTextContent(
        /since|founded|years|best|finest|منذ|تأسس|سنة|سنين|الأفضل|أفضل/i,
      );
      unmount();
    }
  });
});

describe('FAQ and contact direction', () => {
  it.each(['ar', 'en'] as const)('use only logical direction classes (%s)', (locale) => {
    for (const view of [
      <FaqView key="f" data={faq} />,
      <ContactView key="c" data={contact} />,
      <AboutView key="a" data={about} />,
    ]) {
      const { container, unmount } = renderWithLocale(view, locale);
      expect(allClassNames(container).filter((c) => PHYSICAL_DIRECTION_CLASS.test(c))).toEqual([]);
      unmount();
    }
  });
});
