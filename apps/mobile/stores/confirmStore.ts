import { create } from 'zustand';

export interface ConfirmRequest {
  id: number;
  title: string;
  message: string;
  confirmLabel: string;
  destructive: boolean;
  onConfirm: () => void;
}

interface ConfirmState {
  request: ConfirmRequest | null;
  /** Set while the sheet animates out; the host clears `request` after. */
  closing: boolean;
  open: (r: Omit<ConfirmRequest, 'id'>) => void;
  /** Dismisses the open request, running its action first if confirmed. */
  close: (confirmed: boolean) => void;
  clear: () => void;
}

let counter = 0;

/** One confirmation sheet at a time, shown by ConfirmHost in the root
 * layout - the Quiet Joy equivalent of a native confirm alert, used for
 * anything that asks "are you sure?" before doing something. */
export const useConfirmStore = create<ConfirmState>((set, get) => ({
  request: null,
  closing: false,
  open: (r) => set({ request: { ...r, id: ++counter }, closing: false }),
  close: (confirmed) => {
    const req = get().request;
    if (!req || get().closing) return;
    set({ closing: true });
    if (confirmed) req.onConfirm();
  },
  clear: () => set({ request: null, closing: false }),
}));
