import { create } from 'zustand';
import { getConfiguredApiUrl } from '@/lib/config';

/**
 * Which API the app talks to - shared client-only UI state, not server
 * state, so it belongs in Zustand rather than TanStack Query (same split as
 * apps/web/src/stores). Lets Settings swap between the production Render
 * API and a local NestJS server at runtime without a rebuild. Not
 * persisted yet - that waits for Expo SecureStore in the Milestone 3 auth
 * work, alongside the session token.
 */
interface ApiConfigState {
  baseUrl: string;
  setBaseUrl: (baseUrl: string) => void;
}

export const useApiConfigStore = create<ApiConfigState>((set) => ({
  baseUrl: getConfiguredApiUrl(),
  setBaseUrl: (baseUrl) => set({ baseUrl: baseUrl.replace(/\/+$/, '') }),
}));
