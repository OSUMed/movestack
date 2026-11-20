'use client';

import {
  BarChart3,
  CalendarDays,
  Dumbbell,
  Folder,
  LogOut,
  Pencil,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Suspense, useEffect, type ReactNode } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
} from '@/components/ui/sidebar';
import { NavigationShortcuts } from './NavigationShortcuts';
import { ThemeSidebarScene } from './ThemeSidebarScene';
import { useThemeStore } from '@/stores/themeStore';
import { getTheme } from '@/themes/registry';
import { ThemeToggle } from './ThemeToggle';
import { MobileNav } from './MobileNav';
import { FloatingFocusBasket } from '@/components/focus/FloatingFocusBasket';
import { ProductTour } from '@/components/tour/ProductTour';
import { TourQueryStarter } from '@/components/tour/TourQueryStarter';
import { supabase } from '@/services/supabaseClient';
import { useAuthStore } from '@/stores/authStore';
import { useOnboardingStatus } from '@/hooks/useOnboarding';
import { activeNavHref } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: Sun },
  { href: '/exercises', label: 'Exercises', icon: Dumbbell },
  { href: '/exercises/edit', label: 'Edit Exercises', icon: Pencil },
  { href: '/collections', label: 'Collections', icon: Folder },
  { href: '/plan', label: 'Plan', icon: CalendarDays },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  // Workouts tab hidden for now - route still exists, just not linked.
  { href: '/community', label: 'Community', icon: Users },
];

function NavIcon({
  icon: Icon,
  active,
}: {
  icon: typeof Dumbbell;
  active: boolean;
}) {
  return (
    <motion.span
      className="flex items-center"
      whileHover={{ rotate: active ? 0 : [0, -8, 8, -4, 0] }}
      transition={{ duration: 0.4 }}
    >
      <Icon className={active ? 'text-sidebar-primary-foreground' : ''} />
    </motion.span>
  );
}

/** Redirects to /login if there's no session; renders nothing while deciding. */
export function AppShell({ children }: { children: ReactNode }) {
  const { session, loading, onboardingDismissed } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const { data: onboarding, isLoading: onboardingLoading } =
    useOnboardingStatus();
  const shouldShowOnboarding =
    !!onboarding?.onboardingVisible && !onboardingDismissed;
  const themeId = useThemeStore((s) => s.themeId);

  useEffect(() => {
    if (!loading && !session) router.replace('/login');
  }, [loading, session, router]);

  // Routed into the opt-in Starter Library flow before seeing the rest of
  // the app whenever onboardingVisible is true - true by default for new
  // accounts, and re-settable any time from Settings regardless of whether
  // onboarding was already completed, so it can be brought back on demand.
  // `onboardingDismissed` (reset on every sign-in/reload) lets the user
  // click through it once and then navigate normally for the rest of this
  // session, instead of being bounced back on every route change.
  useEffect(() => {
    if (session && shouldShowOnboarding) {
      router.replace('/onboarding');
    }
  }, [session, shouldShowOnboarding, router]);

  if (loading || !session || onboardingLoading || shouldShowOnboarding)
    return null;

  const initial = session.user.email?.[0]?.toUpperCase() ?? '?';
  const activeHref = activeNavHref(
    pathname,
    NAV_ITEMS.map((i) => i.href),
  );

  return (
    <SidebarProvider
      style={{ '--sidebar-width': '17.5rem' } as React.CSSProperties}
    >
      <Sidebar collapsible="icon">
        <SidebarHeader className="px-3 pt-4 pb-2">
          <Link
            href="/exercises"
            className="group flex items-center gap-3 rounded-xl px-1 py-1.5 transition-colors hover:bg-sidebar-accent/60"
          >
            <motion.span
              whileHover={{ scale: 1.08, rotate: -6 }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 400, damping: 15 }}
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm"
            >
              <Dumbbell className="size-5" />
            </motion.span>
            <div className="min-w-0 group-data-[collapsible=icon]:hidden">
              <p className="font-heading text-lg leading-tight font-semibold">
                MoveStack
              </p>
              <p className="truncate text-xs leading-tight text-muted-foreground">
                Small moves. Big progress.
              </p>
            </div>
          </Link>
        </SidebarHeader>
        <SidebarContent className="px-1">
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5">
                {NAV_ITEMS.map((item) => {
                  const active = item.href === activeHref;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={<Link href={item.href} />}
                        isActive={active}
                        tooltip={item.label}
                        className="h-auto rounded-xl p-0 text-[15px] data-active:bg-transparent"
                      >
                        {/* Background, padding, and rounding all live on this
                            one element - the icon sits inside the exact same
                            padded box the active fill covers, so there's no
                            absolute-overlay alignment to get wrong. */}
                        <motion.span
                          whileTap={{ scale: 0.97 }}
                          style={{ minHeight: 54 }}
                          className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 transition-colors duration-150 ${
                            active
                              ? 'bg-sidebar-primary font-semibold text-sidebar-primary-foreground shadow-sm'
                              : 'text-sidebar-foreground/90'
                          }`}
                        >
                          <NavIcon icon={item.icon} active={active} />
                          <span>{item.label}</span>
                        </motion.span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <ThemeSidebarScene
          motif={getTheme(themeId).motif}
          artworkSrc={getTheme(themeId).sidebarArtwork}
        />
        <SidebarFooter className="gap-1 px-1 pb-3">
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href="/settings" />}
                isActive={pathname === '/settings'}
                tooltip="Settings"
                className="h-10 rounded-xl px-3 text-sm"
              >
                <Settings className="size-4" />
                <span>Settings</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton className="h-12 rounded-xl px-2.5" />
                  }
                >
                  <Avatar className="size-7 shrink-0 border border-border">
                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 text-left group-data-[collapsible=icon]:hidden">
                    <p className="truncate text-sm leading-tight font-medium">
                      {session.user.email?.split('@')[0]}
                    </p>
                    <p className="truncate text-xs leading-tight text-muted-foreground">
                      {session.user.email}
                    </p>
                  </div>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="w-56">
                  <DropdownMenuItem disabled className="truncate opacity-100">
                    {session.user.email}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => void supabase.auth.signOut()}
                  >
                    <LogOut className="size-4" /> Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-14 items-center justify-end gap-2 border-b px-4 md:hidden">
          <span className="mr-auto font-heading font-semibold">MoveStack</span>
          <Link
            href="/settings"
            aria-label="Settings"
            className="rounded-md p-2 hover:bg-accent"
          >
            <Settings className="size-5" />
          </Link>
          <ThemeToggle />
        </header>
        <div className="hidden justify-end border-b px-4 py-2 md:flex">
          <ThemeToggle />
        </div>
        <main className="flex-1 overflow-auto p-4 pb-20 md:p-6 md:pb-6">
          {children}
        </main>
        <MobileNav items={NAV_ITEMS} />
        <FloatingFocusBasket />
        <NavigationShortcuts key={pathname} />
        <ProductTour />
        <Suspense fallback={null}>
          <TourQueryStarter />
        </Suspense>
      </SidebarInset>
    </SidebarProvider>
  );
}
