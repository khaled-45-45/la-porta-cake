import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Section, SectionHeading } from '@/components/ui';
import { allClassNames, PHYSICAL_DIRECTION_CLASS, renderWithLocale } from '@/test/render';

import { SLIDE_INTERVAL_MS } from './HeroSlideshow';
import {
  Breadcrumbs,
  CardGrid,
  CardGridSkeleton,
  CtaBand,
  EmptyState,
  HeroSlideshow,
  type HeroSlideItem,
} from './index';

vi.mock('@/i18n/navigation', () => import('@/test/mock-navigation'));

describe('Breadcrumbs', () => {
  const items = [
    { label: 'الرئيسية', href: '/' },
    { label: 'المتجر', href: '/shop' },
    { label: 'حلويات' },
  ];

  it('is a named navigation with an ordered list ending on the current page', () => {
    renderWithLocale(<Breadcrumbs items={items} />, 'ar');
    const nav = screen.getByRole('navigation', { name: 'مسار الصفحة' });
    const list = within(nav).getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(
      within(nav)
        .getAllByRole('link')
        .map((a) => a.getAttribute('href')),
    ).toEqual(['/current', '/current/shop']);
    const current = within(nav).getByText('حلويات');
    expect(current).toHaveAttribute('aria-current', 'page');
    expect(current.tagName).toBe('SPAN');
  });

  it('hides the separators from screen readers', () => {
    const { container } = renderWithLocale(<Breadcrumbs items={items} />, 'en');
    const separators = [...container.querySelectorAll('[aria-hidden="true"]')];
    expect(separators.map((s) => s.textContent)).toEqual(['/', '/']);
  });
});

describe('EmptyState', () => {
  it('says what happened and offers actions', () => {
    renderWithLocale(
      <EmptyState title="Nothing here" body="Try again" actions={<button>Reset</button>} />,
      'en',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Nothing here' })).toBeInTheDocument();
    expect(screen.getByText('Try again')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();
  });
});

describe('CardGridSkeleton', () => {
  it('announces loading once and hides the placeholder shapes', () => {
    renderWithLocale(<CardGridSkeleton count={3} />, 'ar');
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveTextContent('جاري التحميل…');
    expect(within(status).queryByRole('listitem')).toBeNull(); // hidden from the tree
    expect(status.querySelectorAll('li')).toHaveLength(3);
    expect(status.querySelector('.animate-pulse')).toHaveClass('motion-reduce:animate-none');
  });
});

describe('CardGrid', () => {
  it('uses two columns on phones and four from the nav breakpoint', () => {
    renderWithLocale(
      <CardGrid>
        <li>a</li>
      </CardGrid>,
      'en',
    );
    expect(screen.getByRole('list')).toHaveClass('grid-cols-2', 'nav:grid-cols-4');
  });

  it('has a three-column tablet step for designs', () => {
    renderWithLocale(
      <CardGrid variant="designs">
        <li>a</li>
      </CardGrid>,
      'en',
    );
    expect(screen.getByRole('list')).toHaveClass(
      'grid-cols-2',
      'sm:grid-cols-3',
      'nav:grid-cols-4',
    );
  });
});

describe('focus rings on dark areas', () => {
  it('keeps the default ring on the CTA band, because it is drawn on the page around it', () => {
    renderWithLocale(<CtaBand title="t" body="b" actionLabel="a" href="/x" />, 'en');
    // The ring sits 3px outside the band, on the page background (rose-ink on cream 6:1).
    expect(screen.getByRole('link')).not.toHaveClass('focus-ring-on-dark');
  });

  it('switches to the light ring inside ink sections', () => {
    const { container } = renderWithLocale(
      <Section tone="ink">
        <a href="#x">x</a>
      </Section>,
      'en',
    );
    expect(container.querySelector('section')).toHaveClass('focus-ring-on-dark');
  });
});

describe('CtaBand', () => {
  it('is one link carrying the title, text and action', () => {
    renderWithLocale(
      <CtaBand
        title="Want a custom design?"
        body="Made to order."
        actionLabel="Our work"
        href="/our-work"
      />,
      'en',
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/current/our-work');
    expect(link).toHaveTextContent('Want a custom design?Made to order.Our work');
  });
});

describe('SectionHeading with an action', () => {
  it('places the action after the title, keeping the plain form unchanged', () => {
    const { container, rerender } = renderWithLocale(<SectionHeading title="T" lede="L" />, 'en');
    expect(container.firstElementChild?.firstElementChild).toHaveClass('flex', 'flex-col', 'gap-3');
    rerender(<SectionHeading title="T" action={<button type="button">See all</button>} />);
    expect(screen.getByRole('heading', { name: 'T' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'See all' })).toBeInTheDocument();
  });
});

describe('shared components and direction', () => {
  it.each(['ar', 'en'] as const)('use only logical direction classes (%s)', (locale) => {
    const { container } = renderWithLocale(
      <>
        <Breadcrumbs items={[{ label: 'a', href: '/' }, { label: 'b' }]} />
        <EmptyState title="t" body="b" />
        <CardGridSkeleton count={2} />
        <CtaBand title="t" body="b" actionLabel="a" href="/x" />
      </>,
      locale,
    );
    expect(allClassNames(container).filter((c) => PHYSICAL_DIRECTION_CLASS.test(c))).toEqual([]);
  });
});

describe('HeroSlideshow', () => {
  const slides: HeroSlideItem[] = ['panda', 'oreo', 'grad'].map((name) => ({
    key: name,
    href: `/our-work/${name}`,
    image: { src: `/images/designs/${name}.jpg`, alt: `${name} cake photo` },
    title: `${name} cake`,
    detail: 'Birthday',
    action: 'See the design',
  }));
  const labels = {
    label: 'Photos of our cakes',
    slides: ['1 of 3', '2 of 3', '3 of 3'],
    goTo: ['Show photo 1', 'Show photo 2', 'Show photo 3'],
    pause: 'Pause the slideshow',
    play: 'Play the slideshow',
    previous: 'Previous photo',
    next: 'Next photo',
  };
  const preferReducedMotion = (reduce: boolean) =>
    vi.stubGlobal('matchMedia', () => ({
      matches: reduce,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  /** The slide that can be seen and reached: the others are inert and hidden. */
  const shownSlide = () =>
    screen.getAllByRole('group', { hidden: true }).find((g) => !g.hasAttribute('inert'))!;

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is a named carousel showing one slide, the others hidden and out of reach', () => {
    preferReducedMotion(false);
    renderWithLocale(<HeroSlideshow slides={slides} labels={labels} />, 'en');
    const carousel = screen.getByRole('region', { name: 'Photos of our cakes' });
    expect(carousel).toHaveAttribute('aria-roledescription', 'carousel');
    const groups = within(carousel).getAllByRole('group', { hidden: true });
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(['1 of 3', '2 of 3', '3 of 3']);
    expect(groups.filter((g) => g.hasAttribute('inert'))).toHaveLength(2);
    // Only the shown slide's link is reachable: named by the cake, leading to it.
    expect(within(carousel).getByRole('link')).toHaveAttribute('href', '/current/our-work/panda');
    expect(screen.getByRole('img', { name: 'panda cake photo' })).toBeInTheDocument();
  });

  it('turns by itself quietly, and stops with the pause button', () => {
    preferReducedMotion(false);
    vi.useFakeTimers();
    renderWithLocale(<HeroSlideshow slides={slides} labels={labels} />, 'en');
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS));
    expect(shownSlide()).toHaveAttribute('aria-label', '2 of 3');
    // Changes it makes by itself are not announced.
    expect(shownSlide().parentElement).toHaveAttribute('aria-live', 'off');

    act(() => screen.getByRole('button', { name: 'Pause the slideshow' }).click());
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 3));
    expect(shownSlide()).toHaveAttribute('aria-label', '2 of 3');
    expect(shownSlide().parentElement).toHaveAttribute('aria-live', 'polite');
    act(() => screen.getByRole('button', { name: 'Play the slideshow' }).click());
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS));
    expect(shownSlide()).toHaveAttribute('aria-label', '3 of 3');
  });

  it('stops once moved by hand', () => {
    preferReducedMotion(false);
    vi.useFakeTimers();
    renderWithLocale(<HeroSlideshow slides={slides} labels={labels} />, 'en');
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS));
    expect(shownSlide()).toHaveAttribute('aria-label', '2 of 3');
    // Changes it makes by itself are not announced.
    expect(shownSlide().parentElement).toHaveAttribute('aria-live', 'off');

    act(() => screen.getByRole('button', { name: 'Next photo' }).click());
    expect(shownSlide()).toHaveAttribute('aria-label', '3 of 3');
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 3));
    expect(shownSlide()).toHaveAttribute('aria-label', '3 of 3');
    expect(shownSlide().parentElement).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('button', { name: 'Play the slideshow' })).toBeInTheDocument();
  });

  it('holds while the pointer is on the photos', () => {
    preferReducedMotion(false);
    vi.useFakeTimers();
    renderWithLocale(<HeroSlideshow slides={slides} labels={labels} />, 'en');
    const banner = shownSlide().parentElement!;
    fireEvent.pointerEnter(banner);
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 2));
    expect(shownSlide()).toHaveAttribute('aria-label', '1 of 3');
    expect(banner).toHaveAttribute('aria-live', 'polite');
    fireEvent.pointerLeave(banner);
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS));
    expect(shownSlide()).toHaveAttribute('aria-label', '2 of 3');
  });

  it('never starts by itself for visitors who ask for reduced motion', () => {
    preferReducedMotion(true);
    vi.useFakeTimers();
    renderWithLocale(<HeroSlideshow slides={slides} labels={labels} />, 'en');
    act(() => vi.advanceTimersByTime(SLIDE_INTERVAL_MS * 2));
    expect(shownSlide()).toHaveAttribute('aria-label', '1 of 3');
    expect(screen.getByRole('button', { name: 'Play the slideshow' })).toBeInTheDocument();
  });

  it('draws its gate as decoration, hidden from assistive technology', () => {
    preferReducedMotion(true);
    const { container } = renderWithLocale(<HeroSlideshow slides={slides} labels={labels} />, 'en');
    const drawings = [...container.querySelectorAll('svg')].filter(
      (svg) => !svg.closest('a, button'),
    );
    expect(drawings.length).toBeGreaterThan(0);
    for (const svg of drawings) expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('moves by hand: next and previous wrap around, and each dot shows its photo', async () => {
    preferReducedMotion(true);
    const user = userEvent.setup();
    renderWithLocale(<HeroSlideshow slides={slides} labels={labels} />, 'ar');
    await user.click(screen.getByRole('button', { name: 'Previous photo' }));
    expect(shownSlide()).toHaveAttribute('aria-label', '3 of 3');
    await user.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(shownSlide()).toHaveAttribute('aria-label', '1 of 3');
    const dot = screen.getByRole('button', { name: 'Show photo 2' });
    await user.click(dot);
    expect(shownSlide()).toHaveAttribute('aria-label', '2 of 3');
    expect(dot).toHaveAttribute('aria-current', 'true');
  });

  it.each(['ar', 'en'] as const)('uses only logical direction classes (%s)', (locale) => {
    preferReducedMotion(false);
    const { container } = renderWithLocale(
      <HeroSlideshow slides={slides} labels={labels} />,
      locale,
    );
    expect(allClassNames(container).filter((c) => PHYSICAL_DIRECTION_CLASS.test(c))).toEqual([]);
  });
});
