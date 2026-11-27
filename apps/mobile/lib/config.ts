/**
 * Configurable API base URL. `EXPO_PUBLIC_` vars are inlined into the app
 * bundle at build time, the same convention as `NEXT_PUBLIC_` on web (see
 * apps/web/.env.example).
 *
 * The iOS Simulator shares the Mac's network, so `localhost` reaches a
 * locally-running NestJS server directly. A physical device cannot see
 * `localhost` on the Mac - point it at the Mac's LAN IP instead (see
 * apps/mobile/README.md).
 */
export const DEFAULT_API_URL = 'https://movestack-api.onrender.com';
export const LOCAL_API_URL = 'http://localhost:3001';

export function getConfiguredApiUrl(): string {
  return (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL).replace(
    /\/+$/,
    '',
  );
}
