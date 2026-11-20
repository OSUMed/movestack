'use client';

import { useEffect } from 'react';
import { useMobileNavStore } from '@/stores/mobileNavStore';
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
  const hrefs = useMobileNavStore((state) => state.hrefs);
  useEffect(() => {
    void useMobileNavStore.persist.rehydrate();
  }, []);
  const visibleItems = hrefs.flatMap((href) =>
    items.filter((item) => item.href === href),
  );
  const activeHref = activeNavHref(
    pathname,
    items.map((i) => i.href),
  );

  if (!visibleItems.length) return null;

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {visibleItems.map((item) => {
        const active = item.href === activeHref;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-14 min-w-0 flex-1 flex-col items-center gap-1 py-2 text-xs',
              active ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            <item.icon className="size-5" />
            <span className="max-w-full truncate px-1">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
