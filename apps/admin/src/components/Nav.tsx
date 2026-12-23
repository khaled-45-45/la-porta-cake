'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

export interface NavItem {
  href: string;
  label: string;
}

export function Nav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const [pendingNav, setPendingNav] = useState<{ href: string; from: string } | null>(null);

  return (
    <nav aria-label="أقسام لوحة التحكم">
      <ul className="flex gap-1 overflow-x-auto md:flex-col">
        {items.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          const pending = pendingNav?.from === pathname && pendingNav.href === item.href && !active;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                aria-busy={pending || undefined}
                onClick={() => {
                  if (!active) setPendingNav({ href: item.href, from: pathname });
                }}
                className={clsx(
                  'flex min-h-11 touch-manipulation items-center rounded-field px-3 py-2 text-sm whitespace-nowrap transition select-none active:scale-[0.97] md:min-h-0',
                  active
                    ? 'bg-ink text-white'
                    : pending
                      ? 'animate-pulse bg-blush text-ink'
                      : 'hover:bg-sand active:bg-sand',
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
