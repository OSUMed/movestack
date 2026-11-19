'use client';

import {
  Dumbbell,
  Folder,
  LogOut,
  Pencil,
  Settings,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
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
import { ThemeToggle } from './ThemeToggle';
import { MobileNav } from './MobileNav';
import { FloatingFocusBasket } from '@/components/focus/FloatingFocusBasket';
import { supabase } from '@/services/supabaseClient';
import { useAuthStore } from '@/stores/authStore';

const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: Dumbbell },
  { href: '/exercises', label: 'Exercises', icon: Dumbbell },
  { href: '/exercises/edit', label: 'Edit Exercises', icon: Pencil },
  { href: '/collections', label: 'Collections', icon: Folder },
  // Workouts tab hidden for now - route still exists, just not linked.
  { href: '/community', label: 'Community', icon: Users },
];

/** Shared-layout mint pill that glides between nav items as the active route changes. */
function ActiveIndicator() {
  return (
    <motion.div
      layoutId="sidebar-active-pill"
      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
      className="absolute inset-0 rounded-xl border border-primary/30 bg-primary/15"
    />
  );
}

function NavIcon({
  icon: Icon,
  active,
}: {
  icon: typeof Dumbbell;
  active: boolean;
}) {
  return (
    <motion.span
      className="relative z-10 flex items-center"
      whileHover={{ rotate: active ? 0 : [0, -8, 8, -4, 0] }}
      transition={{ duration: 0.4 }}
    >
      <Icon className={active ? 'text-primary' : ''} />
    </motion.span>
  );
}

/** Redirects to /login if there's no session; renders nothing while deciding. */
export function AppShell({ children }: { children: ReactNode }) {
  const { session, loading } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !session) router.replace('/login');
  }, [loading, session, router]);

  if (loading || !session) return null;

  const initial = session.user.email?.[0]?.toUpperCase() ?? '?';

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
                  const active = pathname.startsWith(item.href);
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={<Link href={item.href} />}
                        isActive={active}
                        tooltip={item.label}
                        style={{ minHeight: 54 }}
                        className="relative !h-auto overflow-visible rounded-xl px-3.5 py-3 text-[15px] data-active:bg-transparent"
                      >
                        <motion.span
                          whileTap={{ scale: 0.97 }}
                          className="relative flex w-full items-center gap-3 self-stretch"
                        >
                          {active && <ActiveIndicator />}
                          <NavIcon icon={item.icon} active={active} />
                          <span
                            className={`relative z-10 ${active ? 'font-semibold text-primary' : ''}`}
                          >
                            {item.label}
                          </span>
                        </motion.span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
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
      </SidebarInset>
    </SidebarProvider>
  );
}
