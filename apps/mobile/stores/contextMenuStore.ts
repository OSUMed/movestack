import type { SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { create } from 'zustand';
import type { Rect } from '@/lib/menuPlacement';

export interface ContextMenuItem {
  label: string;
  icon?: SymbolViewProps['name'];
  onPress: () => void;
  destructive?: boolean;
  /** The current choice in a picker. */
  checked?: boolean;
}

/** Items in visual groups, separated by a divider. Empty groups are
 * dropped, so callers can build groups conditionally. */
export type ContextMenuGroups = readonly (readonly ContextMenuItem[])[];

export interface ContextMenu {
  id: number;
  /** The element the menu belongs to, in window coordinates. */
  anchor: Rect;
  groups: ContextMenuGroups;
  /** A copy of the long-pressed row, lifted above the dimmed screen. Absent
   * for pickers, which only anchor to their control. */
  preview?: {
    content: ReactNode;
    style?: StyleProp<ViewStyle>;
    background?: string;
  };
  /** Spoken when the menu opens, in place of a visible title. */
  label: string;
}

interface ContextMenuState {
  menu: ContextMenu | null;
  /** Set while the menu animates out; the host clears `menu` after. */
  closing: boolean;
  /** Runs once the menu has fully gone, so a chosen action that presents
   * a screen never races the menu's own dismissal. */
  pending: (() => void) | null;
  /** Inline hosts inside native modal screens, newest last. The newest
   * renders the menu; with none, the root host does. */
  inlineHosts: string[];
  registerHost: (id: string) => void;
  unregisterHost: (id: string) => void;
  open: (menu: Omit<ContextMenu, 'id'>) => number;
  close: (then?: () => void) => void;
  clear: () => void;
}

let counter = 0;

/** One menu at a time, shown by the ContextMenuHost in the root layout. */
export const useContextMenuStore = create<ContextMenuState>((set, get) => ({
  menu: null,
  closing: false,
  pending: null,
  inlineHosts: [],
  registerHost: (id) => set((s) => ({ inlineHosts: [...s.inlineHosts, id] })),
  unregisterHost: (id) =>
    set((s) => ({ inlineHosts: s.inlineHosts.filter((h) => h !== id) })),
  open: (menu) => {
    const id = ++counter;
    const groups = menu.groups.filter((g) => g.length > 0);
    set({ menu: { ...menu, groups, id }, closing: false, pending: null });
    return id;
  },
  close: (then) => {
    if (!get().menu || get().closing) return;
    set({ closing: true, pending: then ?? null });
  },
  clear: () => set({ menu: null, closing: false, pending: null }),
}));
