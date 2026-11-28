import { create } from 'zustand';

export interface Toast {
  id: number;
  message: string;
  /** Reverses the persisted operation this message describes. */
  undo?: () => Promise<unknown> | void;
}

interface ToastState {
  current: Toast | null;
  show: (message: string, undo?: Toast['undo']) => void;
  dismiss: (id: number) => void;
}

let counter = 0;

/** One acknowledgment at a time: a new one replaces the last, so the
 * message and its Undo always describe the same operation. */
export const useToastStore = create<ToastState>((set) => ({
  current: null,
  show: (message, undo) => set({ current: { id: ++counter, message, undo } }),
  dismiss: (id) => set((s) => (s.current?.id === id ? { current: null } : s)),
}));

export const toast = (message: string, undo?: Toast['undo']) =>
  useToastStore.getState().show(message, undo);
