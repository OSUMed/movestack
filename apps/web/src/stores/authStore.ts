import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

/**
 * The Supabase session, kept in sync via `onAuthStateChange` (wired up in
 * app/providers.tsx). Shared client state, not server state - it doesn't
 * come from a fetch, so it doesn't belong in TanStack Query.
 */
interface AuthState {
  session: Session | null;
  /** True until the first getSession()/onAuthStateChange call resolves. */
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
