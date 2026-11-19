'use client';

import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { activeNavHref, cn } from '@/lib/utils';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Bottom tab bar, shown instead of the sidebar below the md breakpoint. */
export function MobileNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const activeHref = activeNavHref(
    pathname,
    items.map((i) => i.href),
  );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background/95 backdrop-blur md:hidden">
      {items.map((item) => {
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex flex-1 flex-col items-center gap-1 py-2 text-xs',
              active ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            <item.icon className="size-5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
