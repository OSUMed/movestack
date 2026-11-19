import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  JwtBearerProvider,
  JwtSigner,
  type Duration,
  type JwtClaims,
} from '@nestjs/authentication';
import type { SupabaseUser } from '../../src/auth/supabase-user.interface.js';

/**
 * Test double for SupabaseAuth: identical `validate()` logic, but verifies
 * against a static HMAC secret instead of a live JWKS fetch - fast,
 * deterministic, and tests the exact same guard/provider wiring.
 */
export const TEST_JWT_SECRET = 'a-test-only-secret-at-least-32-bytes-long!';
export const TEST_ISSUER = 'https://test.supabase.co/auth/v1';
export const TEST_AUDIENCE = 'authenticated';

@Injectable()
export class FakeJwtAuth extends JwtBearerProvider<SupabaseUser> {
  constructor(registry: AuthenticationRegistry) {
    super({
      key: TEST_JWT_SECRET,
      issuer: TEST_ISSUER,
      audience: TEST_AUDIENCE,
    });
    registry.registerProvider(this);
  }

  protected validate(claims: JwtClaims): SupabaseUser | null {
    if (!claims.sub) return null;
    return {
      id: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : undefined,
    };
  }
}

/** Signs a token the way a real Supabase access token would be shaped, for tests. */
export function signTestToken(
  sub: string,
  options: { ttl?: Duration; now?: () => number } = {},
): string {
  const signer = new JwtSigner({
    key: TEST_JWT_SECRET,
    issuer: TEST_ISSUER,
    audience: TEST_AUDIENCE,
    now: options.now,
  });
  return signer.sign({ sub }, { ttl: options.ttl ?? '15m' });
}

/** Same claims, signed with a different secret - simulates a forged/invalid token. */
export function signTokenWithWrongSecret(sub: string): string {
  const signer = new JwtSigner({
    key: 'a-completely-different-secret-at-least-32-bytes',
    issuer: TEST_ISSUER,
    audience: TEST_AUDIENCE,
  });
  return signer.sign({ sub });
}
