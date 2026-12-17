import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/**
 * The top of the arch: the same curve as the hero gate's opening on a phone, so a cake
 * photo in a card reads as a small copy of the big doorway. Percentages keep the curve
 * the same on every width.
 */
export const ARCH_TOP = 'rounded-t-[50%_36%]';

interface ArchFrameProps {
  /**
   * Draw the gate's line around the arch: one thin line a few pixels out, with a short
   * bar where the curve springs from each side, like a column's capital. A light copy
   * of the hero gate, without the columns, so it costs no room in a card.
   */
  outlined?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * The doorway arch, La Porta's signature shape. Put a photo in it; the photo sets the
 * height. The shape is symmetric, so it is the same in Arabic and English.
 */
export function ArchFrame({ outlined = false, className, children }: ArchFrameProps) {
  return (
    <div
      data-outlined={outlined || undefined}
      className={cn('relative', outlined && 'px-1 pt-1.5', className)}
    >
      <div className={cn('overflow-hidden', ARCH_TOP)}>{children}</div>
      {outlined ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 text-gate">
          <span
            className={cn('absolute inset-0 border-[1.25px] border-b-0 border-current', ARCH_TOP)}
          />
          <span className="absolute -start-[3px] top-[36%] h-[1.25px] w-[7px] bg-current" />
          <span className="absolute -end-[3px] top-[36%] h-[1.25px] w-[7px] bg-current" />
        </span>
      ) : null}
    </div>
  );
}
