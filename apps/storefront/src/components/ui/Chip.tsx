import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

interface ChipProps extends ComponentProps<'button'> {
  /** Whether this option is currently chosen. Announced to screen readers. */
  selected?: boolean;
}

// Filter chips: frosted pills; the chosen one turns navy.
const base =
  'inline-flex min-h-11 items-center gap-2 rounded-pill border-[1.5px] px-4.5 font-body text-[0.9375rem] font-medium transition-colors';
const unselected = 'border-sand bg-sand text-ink hover:border-ink';
const selectedStyle = 'border-ink bg-ink text-paper';

/** Chip styles, for links that look like chips (e.g. shop sections). */
export function chipClassName(selected = false, className?: string): string {
  return cn(base, selected ? selectedStyle : unselected, className);
}

/** A selectable filter option. */
export function Chip({ selected = false, className, type = 'button', ...props }: ChipProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={chipClassName(selected, className)}
      {...props}
    />
  );
}
