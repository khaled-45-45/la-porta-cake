import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

export type CardGridVariant = 'products' | 'shelf' | 'designs';

// Mobile first. Products: 2 columns, 4 from 1100px (prototype .g4).
// Shelf: one row that scrolls sideways below 1100px (a little of the next card shows, so
// it reads as more to see), then 4 columns. Its items should snap (snap-start).
// Designs: 2 columns, 3 from 640px, 4 from 1100px (prototype .gal).
const variants: Record<CardGridVariant, string> = {
  // --shelf-bleed: half the column gap, so the product shelves of a row meet.
  products:
    'grid-cols-2 gap-x-4 gap-y-8 [--shelf-bleed:8px] sm:gap-x-6 sm:gap-y-10 sm:[--shelf-bleed:12px] nav:grid-cols-4',
  shelf:
    'snap-x snap-mandatory auto-cols-[42%] grid-flow-col gap-x-4 overflow-x-auto [--shelf-bleed:8px] [scrollbar-width:thin] sm:auto-cols-[29%] sm:gap-x-6 sm:[--shelf-bleed:12px] nav:grid-flow-row nav:grid-cols-4 nav:overflow-visible',
  designs: 'grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 nav:grid-cols-4',
};

interface CardGridProps extends ComponentProps<'ul'> {
  variant?: CardGridVariant;
}

/** A responsive list of cards. Each child should be an <li>. */
export function CardGrid({ variant = 'products', className, ...props }: CardGridProps) {
  return <ul className={cn('m-0 grid list-none p-0', variants[variant], className)} {...props} />;
}
