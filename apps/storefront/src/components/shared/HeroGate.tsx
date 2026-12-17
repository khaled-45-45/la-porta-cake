import type { ReactNode, SVGProps } from 'react';

import { cn } from '@/lib/cn';

/**
 * The arch of the gate: elliptical top corners, a near half circle on phones (the banner
 * is tall there) and a flatter arch on wide screens. Shared by the arch line and the photo
 * inside it so the two stay concentric.
 */
export const GATE_ARCH = 'rounded-t-[50%_36%] sm:rounded-t-[50%_30%]';

/**
 * Every line of the drawing: thin and round. The SVGs carry the gate-lines utility, so the
 * lines keep this weight at any size.
 */
export const GATE_LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const satisfies SVGProps<SVGGElement>;

/** One scroll of an Ionic capital, drawn on the left; the right one is its mirror. */
const VOLUTE =
  'M17 5.5C10 5.5 3 7 3 12.5A6.5 6.5 0 0 0 16 12.5A4 4 0 0 0 8 12.5A1.8 1.8 0 0 0 11.6 12.5';

/** An Ionic column: a capital with two scrolls, a plain shaft with a sunk panel, a base. */
function Column() {
  return (
    <span aria-hidden="true" className="flex w-6 shrink-0 flex-col sm:w-16">
      <svg viewBox="0 0 56 24" className="block w-full overflow-visible gate-lines">
        <g {...GATE_LINE}>
          <path d="M1 1.5H55M3 5H53" />
          <path d={VOLUTE} />
          <path d={VOLUTE} transform="translate(56 0) scale(-1 1)" />
          <path d="M16 12.5Q28 19 40 12.5" />
          <path d="M14 21H42M16 23.5H40" />
        </g>
      </svg>
      <span className="relative mx-auto block w-[64%] flex-1 border-x-[1.25px] border-current">
        <span className="absolute inset-x-[22%] inset-y-1.5 rounded-pill border-[1.25px] border-current sm:inset-y-3" />
      </span>
      <svg viewBox="0 0 56 18" className="block w-full overflow-visible gate-lines">
        <g {...GATE_LINE}>
          <path d="M10 1H46" />
          <rect x="7" y="3" width="42" height="5" rx="2.5" />
          <rect x="2" y="10" width="52" height="7" rx="0.5" />
        </g>
      </svg>
    </span>
  );
}

/**
 * The gate drawn round the home slideshow (the owner's pick, 2026-12-09): a beam on two
 * Ionic columns and an arch whose inside is the photo. Thin lines in the gate colour, so
 * the cakes stay the thing to look at. The pediment over it is the site's crown, above the
 * header. Everything here is decoration and hidden from assistive technology; the
 * slideshow inside keeps its own roles.
 */
export function HeroGate({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('text-gate', className)}>
      <div aria-hidden="true" className="h-[1.25px] bg-current" />
      <div className="flex items-stretch gap-2 sm:gap-4">
        <Column />
        <div
          className={cn(
            'mt-2 min-w-0 flex-1 border-[1.25px] border-b-0 border-current px-2.5 pt-2.5 sm:mt-3 sm:px-4 sm:pt-4',
            GATE_ARCH,
          )}
        >
          {children}
        </div>
        <Column />
      </div>
    </div>
  );
}
