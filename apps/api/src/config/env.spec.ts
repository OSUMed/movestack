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

describe('MCP account configuration', () => {
  const base = { DATABASE_URL, SUPABASE_URL };
  const owner = '11111111-1111-4111-8111-111111111111';
  const other = '22222222-2222-4222-8222-222222222222';
  const legacy = { MCP_OWNER_ID: owner, MCP_PAT_SHA256: 'a'.repeat(64) };

  it('keeps the existing account and permits empty slots', () => {
    expect(
      validateEnv({ ...base, ...legacy, MCP_USERS: '[null,null,null]' })
        .MCP_CREDENTIALS,
    ).toEqual([{ userId: owner, tokenSha256: legacy.MCP_PAT_SHA256 }]);
    expect(
      validateEnv({ ...base, MCP_USERS: '[null,null,null,null]' })
        .MCP_CREDENTIALS,
    ).toEqual([]);
  });

  it('rejects duplicate digests including the existing account', () => {
    const MCP_USERS = JSON.stringify([
      { userId: other, tokenSha256: legacy.MCP_PAT_SHA256 },
    ]);
    expect(() => validateEnv({ ...base, ...legacy, MCP_USERS })).toThrow(
      /MCP_USERS/,
    );
  });

  it('rejects malformed configuration and more than four slots', () => {
    for (const MCP_USERS of ['{', '[{}]', '[null,null,null,null,null]']) {
      expect(() => validateEnv({ ...base, MCP_USERS })).toThrow(/MCP_USERS/);
    }
  });
});
