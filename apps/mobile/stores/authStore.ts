import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

/** The Supabase session, kept in sync via `onAuthStateChange` in
 * app/_layout.tsx - mirrors apps/web/src/stores/authStore.ts. */
interface AuthState {
  session: Session | null;
  /** True until the first getSession() call resolves. */
  loading: boolean;
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  loading: true,
  setSession: (session) => set({ session }),
  setLoading: (loading) => set({ loading }),
}));
