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
  /** True once the user has clicked through the onboarding screen for this
   * browser session - lets them navigate the app without being bounced
   * straight back to /onboarding on every route change. Reset on sign-out
   * (app/providers.tsx) and on every fresh page load (it's never
   * persisted), so onboardingVisible reappearing "on sign-in" still means
   * on each real sign-in/reload, not just once ever. */
  onboardingDismissed: boolean;
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
  setOnboardingDismissed: (dismissed: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  loading: true,
  onboardingDismissed: false,
  setSession: (session) => set({ session }),
  setLoading: (loading) => set({ loading }),
  setOnboardingDismissed: (onboardingDismissed) => set({ onboardingDismissed }),
}));
