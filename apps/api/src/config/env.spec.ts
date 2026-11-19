import { validateEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:pass@localhost:5433/db';
const SUPABASE_URL = 'https://example.supabase.co';

describe('validateEnv', () => {
  it('applies development defaults', () => {
    const env = validateEnv({ DATABASE_URL, SUPABASE_URL });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3001);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000']);
  });

  it('parses a comma-separated CORS origin list', () => {
    const env = validateEnv({
      DATABASE_URL,
      SUPABASE_URL,
      CORS_ORIGINS: 'https://a.example.com, https://b.example.com',
    });

    expect(env.CORS_ORIGINS).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ]);
  });

  it('requires CORS_ORIGINS in production', () => {
    expect(() =>
      validateEnv({ DATABASE_URL, SUPABASE_URL, NODE_ENV: 'production' }),
    ).toThrow(/CORS_ORIGINS/);
  });

  it('rejects a missing or non-PostgreSQL DATABASE_URL', () => {
    expect(() => validateEnv({ SUPABASE_URL })).toThrow(/DATABASE_URL/);
    expect(() =>
      validateEnv({ DATABASE_URL: 'mysql://x', SUPABASE_URL }),
    ).toThrow(/DATABASE_URL/);
  });

  it('rejects a missing or malformed SUPABASE_URL', () => {
    expect(() => validateEnv({ DATABASE_URL })).toThrow(/SUPABASE_URL/);
    expect(() =>
      validateEnv({ DATABASE_URL, SUPABASE_URL: 'not-a-url' }),
    ).toThrow(/SUPABASE_URL/);
  });
});
