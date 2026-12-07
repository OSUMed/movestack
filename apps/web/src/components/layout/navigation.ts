import {
  BarChart3,
  CalendarDays,
  Crosshair,
  Dumbbell,
  Folder,
  History,
  Pencil,
  Sun,
  Users,
} from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: Sun },
  { href: '/history', label: 'Past practice', icon: History },
  { href: '/exercises', label: 'Exercises', icon: Dumbbell },
  { href: '/exercises/edit', label: 'Edit Exercises', icon: Pencil },
  { href: '/collections', label: 'Collections', icon: Folder },
  { href: '/focus', label: 'Focus', icon: Crosshair },
  { href: '/plan', label: 'Plan', icon: CalendarDays },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  // Workouts tab hidden for now - route still exists, just not linked.
  // Community is web-only and stays.
  { href: '/community', label: 'Community', icon: Users },
];
