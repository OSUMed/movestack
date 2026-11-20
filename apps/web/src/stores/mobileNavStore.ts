import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { NAV_ITEMS } from '@/components/layout/navigation';

export const DEFAULT_MOBILE_NAV = [
  '/today',
  '/exercises',
  '/analytics',
  '/plan',
];
export const MAX_MOBILE_NAV = 5;

export function validMobileNav(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_MOBILE_NAV];
  return [...new Set(value)]
    .filter(
      (href): href is string =>
        typeof href === 'string' &&
        NAV_ITEMS.some((item) => item.href === href),
    )
    .slice(0, MAX_MOBILE_NAV);
}

export const useMobileNavStore = create<{
  hrefs: string[];
  setHrefs: (hrefs: string[]) => void;
}>()(
  persist(
    (set) => ({
      hrefs: [...DEFAULT_MOBILE_NAV],
      setHrefs: (hrefs) => set({ hrefs: validMobileNav(hrefs) }),
    }),
    {
      name: 'movestack:mobile-navigation',
      skipHydration: true,
      partialize: (state) => ({ hrefs: state.hrefs }),
      merge: (saved, current) => ({
        ...current,
        hrefs: validMobileNav(
          (saved as { hrefs?: unknown } | undefined)?.hrefs,
        ),
      }),
    },
  ),
);
