'use client';

import {
  Dumbbell,
  Folder,
  LayoutGrid,
  LogOut,
  Pencil,
  Settings,
  Users,
} from 'lucide-react';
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
import { supabase } from '@/services/supabaseClient';
import { useAuthStore } from '@/stores/authStore';

const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: Dumbbell },
  { href: '/exercises', label: 'Exercises', icon: Dumbbell },
  { href: '/exercises/edit', label: 'Edit Exercises', icon: Pencil },
  { href: '/collections', label: 'Collections', icon: Folder },
  { href: '/workouts', label: 'Workouts', icon: LayoutGrid },
  { href: '/community', label: 'Community', icon: Users },
];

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
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <Link
            href="/exercises"
            className="flex items-center gap-2 px-2 py-1.5 font-heading font-semibold"
          >
            <Dumbbell className="size-5 text-primary" />
            <span className="group-data-[collapsible=icon]:hidden">
              MoveStack
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV_ITEMS.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={pathname.startsWith(item.href)}
                      tooltip={item.label}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href="/settings" />}
                isActive={pathname === '/settings'}
                tooltip="Settings"
              >
                <Settings />
                <span>Settings</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger render={<SidebarMenuButton />}>
                  <Avatar className="size-5">
                    <AvatarFallback className="text-[10px]">
                      {initial}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate">{session.user.email}</span>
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
      </SidebarInset>
    </SidebarProvider>
  );
}
