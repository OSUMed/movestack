import { createClient } from '@supabase/supabase-js';

/**
 * The only place the app talks to Supabase directly - exclusively for Auth
 * (signup/login/logout/session). All data access goes through NestJS.
 */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
);
