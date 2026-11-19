import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  type JwtClaims,
} from '@nestjs/authentication';
import type { Env } from '../config/env.js';
import type { SupabaseUser } from './supabase-user.interface.js';

/**
 * Verifies `Authorization: Bearer <token>` against Supabase's own signing
 * keys (JWKS) - signature, issuer, audience and expiration, per
 * https://docs.nestjs.com/recipes/supabase. No shared secret involved: this
 * only reads Supabase's public keys.
 */
@Injectable()
export class SupabaseAuth extends JwtBearerProvider<SupabaseUser> {
  constructor(
    config: ConfigService<Env, true>,
    registry: AuthenticationRegistry,
  ) {
    const supabaseUrl = config.get('SUPABASE_URL', { infer: true });
    super({
      jwks: `${supabaseUrl}/auth/v1/.well-known/jwks.json`,
      issuer: `${supabaseUrl}/auth/v1`,
      audience: 'authenticated',
    });
    registry.registerProvider(this);
  }

  /** `claims.sub` is the Supabase Auth user id - the same id as profiles.id. */
  protected validate(claims: JwtClaims): SupabaseUser | null {
    if (!claims.sub) return null;

    const appMetadata = claims.app_metadata as
      Record<string, unknown> | undefined;
    return {
      id: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : undefined,
      role:
        typeof appMetadata?.role === 'string' ? appMetadata.role : undefined,
    };
  }
}
