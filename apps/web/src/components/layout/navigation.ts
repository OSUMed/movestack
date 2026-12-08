import {
  BarChart3,
  CalendarDays,
  Crosshair,
  Dumbbell,
  Folder,
  History,
  Pencil,
  Sun,
} from 'lucide-react';

export const NAV_ITEMS = [
  { href: '/today', label: 'Today', icon: Sun },
  { href: '/history', label: 'Log past exercises', icon: History },
  { href: '/exercises', label: 'Exercises', icon: Dumbbell },
  { href: '/exercises/edit', label: 'Edit Exercises', icon: Pencil },
  { href: '/collections', label: 'Collections', icon: Folder },
  { href: '/focus', label: 'Focus', icon: Crosshair },
  { href: '/plan', label: 'Plan', icon: CalendarDays },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  // Workouts and Community are hidden for now - their routes still exist,
  // just not linked.
];
