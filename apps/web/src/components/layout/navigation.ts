import {
  BarChart3,
  CalendarDays,
  Dumbbell,
  Folder,
  Pencil,
  Sun,
  Users,
} from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: Sun },
  { href: '/exercises', label: 'Exercises', icon: Dumbbell },
  { href: '/exercises/edit', label: 'Edit Exercises', icon: Pencil },
  { href: '/collections', label: 'Collections', icon: Folder },
  { href: '/plan', label: 'Plan', icon: CalendarDays },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  // Workouts tab hidden for now - route still exists, just not linked.
  { href: '/community', label: 'Community', icon: Users },
];
