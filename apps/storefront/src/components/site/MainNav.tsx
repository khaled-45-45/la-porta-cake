'use client';

import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { NavKey } from '@/lib/routes';
import { sectionForPath } from '@/lib/routes';

export interface NavItem {
  key: NavKey;
  href: string;
  label: string;
}

interface MainNavProps {
  items: readonly NavItem[];
  /** Accessible name of the navigation landmark. */
  label: string;
  className?: string;
}

/**
 * Desktop navigation. The current section is cherry with a cherry underline and is
 * announced with aria-current="page". Hidden below the nav breakpoint, where the
 * mobile menu takes over.
 */
export function MainNav({ items, label, className }: MainNavProps) {
  const current = sectionForPath(usePathname());

  return (
    <nav aria-label={label} className={cn('max-nav:hidden', className)}>
      <ul className="m-0 flex list-none gap-5 p-0 font-display text-[1.125rem] font-medium xl:gap-6">
        {items.map((item) => {
          const active = item.key === current;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-block border-b-[3px] py-1.5 no-underline transition-colors',
                  active ? 'border-rose text-rose-ink' : 'border-transparent hover:border-line',
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
