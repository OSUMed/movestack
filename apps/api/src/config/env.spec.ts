import { validateEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:pass@localhost:5433/db';

describe('validateEnv', () => {
  it('applies development defaults', () => {
    const env = validateEnv({ DATABASE_URL });

    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(3001);
    expect(env.CORS_ORIGINS).toEqual(['http://localhost:3000']);
  });

  it('parses a comma-separated CORS origin list', () => {
    const env = validateEnv({
      DATABASE_URL,
      CORS_ORIGINS: 'https://a.example.com, https://b.example.com',
    });

    expect(env.CORS_ORIGINS).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ]);
  });

  it('requires CORS_ORIGINS in production', () => {
    expect(() => validateEnv({ DATABASE_URL, NODE_ENV: 'production' })).toThrow(
      /CORS_ORIGINS/,
    );
  });

  it('rejects a missing or non-PostgreSQL DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
    expect(() => validateEnv({ DATABASE_URL: 'mysql://x' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
