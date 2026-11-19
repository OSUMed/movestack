import { Module } from '@nestjs/common';
import { SupabaseAuth } from './supabase-auth.provider.js';

/**
 * Registers the Supabase JWT credential provider. `SupabaseAuth` registers
 * itself with `AuthenticationRegistry` from its own constructor (see
 * supabase-auth.provider.ts) - this module's only job is to instantiate it
 * as a singleton.
 */
@Module({
  providers: [SupabaseAuth],
})
export class AuthModule {}
