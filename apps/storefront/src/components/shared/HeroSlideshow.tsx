'use client';

import Image from 'next/image';
import type { FocusEvent, ReactNode } from 'react';
import { useEffect, useId, useState, useSyncExternalStore } from 'react';

import { ChevronEndIcon, PauseIcon, PlayIcon } from '@/components/icons';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

import { GATE_ARCH, HeroGate } from './HeroGate';

/** How long each photo shows before the next one fades in. */
export const SLIDE_INTERVAL_MS = 5000;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const subscribeMotion = (onChange: () => void) => {
  const media = window.matchMedia?.(REDUCED_MOTION);
  media?.addEventListener('change', onChange);
  return () => media?.removeEventListener('change', onChange);
};
const prefersReducedMotion = () => window.matchMedia?.(REDUCED_MOTION).matches ?? false;

export interface HeroSlideItem {
  key: string;
  href: string;
  image: { src: string; alt: string };
  title: string;
  /** A short line under the title: the price, or the occasions. */
  detail: ReactNode;
  /** What the link opens, shown as a button ("See the design"). */
  action: string;
}

interface HeroSlideshowProps {
  slides: readonly HeroSlideItem[];
  labels: {
    /** The slideshow's name. */
    label: string;
    /** "1 of 5" for each slide, in order. */
    slides: readonly string[];
    /** "Show photo 1" for each slide, in order. */
    goTo: readonly string[];
    pause: string;
    play: string;
    previous: string;
    next: string;
  };
}

/**
 * The photo slideshow that opens the home page (decision 0019), inside the drawn gate: one
 * big photo at a time, fading to the next every few seconds, with a frosted card naming the
 * cake and linking to it.
 *
 * Accessibility (WAI-ARIA carousel pattern, WCAG 2.2.2): a pause button stops the turning,
 * and it never starts for visitors who ask for reduced motion. It holds while the pointer
 * or keyboard focus is on it, and moving it by hand (an arrow or a dot) stops it too. Only
 * the shown slide can be reached; the others are inert. While it turns by itself, screen
 * readers are not told of each change; once it is held, paused or moved by hand, the new
 * slide is announced.
 */
export function HeroSlideshow({ slides, labels }: HeroSlideshowProps) {
  const [index, setIndex] = useState(0);
  // null until the visitor pauses, plays or moves it: then their choice wins over their
  // motion setting.
  const [stopped, setStopped] = useState<boolean | null>(null);
  const [held, setHeld] = useState({ pointer: false, focus: false });
  const reducedMotion = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => false);
  const ids = useId();

  const count = slides.length;
  const playing = count > 1 && !(stopped ?? reducedMotion);
  const turning = playing && !held.pointer && !held.focus;

  useEffect(() => {
    if (!turning) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [turning, count]);

  if (count === 0) return null;

  const show = (next: number) => {
    setStopped(true);
    setIndex(((next % count) + count) % count);
  };
  const onBlur = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget))
      setHeld((h) => ({ ...h, focus: false }));
  };
  const controlClass =
    'inline-flex size-10 items-center justify-center rounded-pill border border-line bg-paper text-ink transition-colors hover:border-rose hover:text-rose-ink';

  return (
    <section
      aria-roledescription="carousel"
      aria-label={labels.label}
      onFocus={() => setHeld((h) => ({ ...h, focus: true }))}
      onBlur={onBlur}
    >
      <HeroGate>
        <div
          id={`${ids}-slides`}
          aria-live={turning ? 'off' : 'polite'}
          onPointerEnter={() => setHeld((h) => ({ ...h, pointer: true }))}
          onPointerLeave={() => setHeld((h) => ({ ...h, pointer: false }))}
          className={cn(
            'relative isolate aspect-[4/5] overflow-hidden bg-blush sm:aspect-[21/9]',
            GATE_ARCH,
          )}
        >
          {slides.map((slide, i) => {
            const shown = i === index;
            return (
              <div
                key={slide.key}
                role="group"
                aria-roledescription="slide"
                aria-label={labels.slides[i]}
                aria-hidden={!shown}
                inert={!shown}
                className={cn(
                  'absolute inset-0 transition-opacity duration-700 ease-out',
                  shown ? 'z-10 opacity-100' : 'opacity-0',
                )}
              >
                <Link href={slide.href} className="group block size-full no-underline">
                  {/* On wide screens the photo stands at the end of the banner and its
                      backdrop fills the rest: a patch of the photo's top corner, blown up
                      and blurred, so the photo's faded edge meets its own colour. */}
                  <Image
                    src={slide.image.src}
                    alt=""
                    fill
                    sizes="64px"
                    className="origin-[8%_6%] scale-[10] object-cover object-top blur-lg max-sm:hidden rtl:origin-[92%_6%]"
                  />
                  <span className="absolute inset-0 sm:inset-x-auto sm:end-0 sm:aspect-[4/5] sm:[mask-image:linear-gradient(to_right,transparent,black_40%)] sm:rtl:[mask-image:linear-gradient(to_left,transparent,black_40%)]">
                    <Image
                      src={slide.image.src}
                      alt={slide.image.alt}
                      fill
                      sizes="(min-width: 640px) 460px, 100vw"
                      preload={i === 0}
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                  </span>
                  {/* The cake's frosted card, on the photo in both palettes (photo colours).
                      It leaves before the photo and comes after it, so two cards never mix. */}
                  <span
                    className={cn(
                      'absolute inset-x-3 bottom-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 rounded-card border border-white/60 bg-white/55 py-3 ps-4 pe-3 text-ink shadow-[0_18px_40px_-20px_rgb(70_30_30/0.45)] backdrop-blur-md palette-photo sm:inset-x-auto sm:start-[6%] sm:top-1/2 sm:bottom-auto sm:flex sm:w-[min(25rem,38%)] sm:-translate-y-1/2 sm:flex-col sm:items-stretch sm:gap-1.5 sm:rounded-panel sm:p-7',
                      shown
                        ? 'opacity-100 transition-opacity delay-300 duration-300'
                        : 'opacity-0 transition-opacity duration-200',
                    )}
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate font-title text-base leading-snug sm:text-display-m sm:font-display sm:leading-tight sm:whitespace-normal">
                        {slide.title}
                      </span>
                      <span className="text-small text-muted sm:mt-1.5">{slide.detail}</span>
                    </span>
                    {/* A round arrow on phones, a button with words on wide screens. */}
                    <span className="inline-flex size-10 shrink-0 items-center justify-center gap-1.5 rounded-pill border border-ink/30 text-ink transition-colors group-hover:border-ink sm:mt-3 sm:size-auto sm:self-start sm:rounded-button sm:border-rose sm:bg-rose sm:px-5 sm:py-2.5 sm:text-small sm:font-bold sm:text-on-rose sm:group-hover:border-rose-dark sm:group-hover:bg-rose-dark">
                      <span className="max-sm:sr-only">{slide.action}</span>
                      <ChevronEndIcon className="size-4" />
                    </span>
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      </HeroGate>

      {count > 1 ? (
        <div className="mt-4 flex items-center justify-center gap-3 sm:mt-5">
          <button
            type="button"
            aria-controls={`${ids}-slides`}
            onClick={() => show(index - 1)}
            className={controlClass}
          >
            <ChevronEndIcon className="size-5 -scale-x-100 rtl:scale-x-100" />
            <span className="sr-only">{labels.previous}</span>
          </button>
          <ul className="m-0 flex list-none items-center p-0">
            {slides.map((slide, i) => (
              <li key={slide.key}>
                <button
                  type="button"
                  aria-controls={`${ids}-slides`}
                  aria-current={i === index ? 'true' : undefined}
                  onClick={() => show(i)}
                  className="group/dot inline-flex size-7 items-center justify-center"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'block h-2 rounded-pill transition-all',
                      i === index ? 'w-6 bg-rose' : 'w-2 bg-muted group-hover/dot:bg-ink',
                    )}
                  />
                  <span className="sr-only">{labels.goTo[i]}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            aria-controls={`${ids}-slides`}
            onClick={() => show(index + 1)}
            className={controlClass}
          >
            <ChevronEndIcon className="size-5" />
            <span className="sr-only">{labels.next}</span>
          </button>
          <button
            type="button"
            onClick={() => setStopped(playing)}
            className={cn(controlClass, 'ms-1')}
          >
            {playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
            <span className="sr-only">{playing ? labels.pause : labels.play}</span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
