import { z } from 'zod';

const DEV_DEFAULT_ORIGINS = ['http://localhost:3000'];

const originList = z
  .string()
  .optional()
  .transform((value) =>
    (value ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.url({ message: 'CORS_ORIGINS must be full origins' })));

const tokenDigest = z
  .string()
  .regex(/^[a-f0-9]{64}$/, 'must be a lowercase SHA-256 hex digest');

const mcpUsers = z
  .string()
  .optional()
  .transform((value, ctx): unknown => {
    if (!value?.trim()) return [];
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: 'custom', message: 'must be valid JSON' });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(
        z
          .strictObject({ userId: z.guid(), tokenSha256: tokenDigest })
          .nullable(),
      )
      .max(4),
  )
  .transform((entries) => entries.filter((entry) => entry !== null));

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, 'must be a PostgreSQL connection string'),
    CORS_ORIGINS: originList,
    // Used to verify Supabase Auth access tokens (JWKS endpoint + issuer).
    // No service-role or anon key needed here: verification only reads
    // Supabase's public signing keys.
    SUPABASE_URL: z.url({ message: 'must be the Supabase project URL' }),
    MCP_PAT_SHA256: tokenDigest.optional(),
    MCP_OWNER_ID: z.guid().optional(),
    MCP_USERS: mcpUsers,
  })
  .superRefine((env, ctx) => {
    if (!!env.MCP_PAT_SHA256 !== !!env.MCP_OWNER_ID) {
      ctx.addIssue({
        code: 'custom',
        path: ['MCP_PAT_SHA256'],
        message: 'MCP_PAT_SHA256 and MCP_OWNER_ID must be configured together',
      });
    }
    const credentials = mcpCredentials(env);
    if (
      credentials.length > 4 ||
      new Set(credentials.map((entry) => entry.userId.toLowerCase())).size !==
        credentials.length ||
      new Set(credentials.map((entry) => entry.tokenSha256)).size !==
        credentials.length
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['MCP_USERS'],
        message:
          'configure up to four users with distinct user IDs and distinct token digests, including the single-user credential if set',
      });
    }
    if (env.NODE_ENV === 'production' && env.CORS_ORIGINS.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['CORS_ORIGINS'],
        message: 'is required in production',
      });
    }
  })
  .transform((env) => ({
    ...env,
    MCP_CREDENTIALS: mcpCredentials(env),
    CORS_ORIGINS:
      env.CORS_ORIGINS.length > 0 ? env.CORS_ORIGINS : DEV_DEFAULT_ORIGINS,
  }));

function mcpCredentials(env: {
  MCP_USERS: { userId: string; tokenSha256: string }[];
  MCP_OWNER_ID?: string;
  MCP_PAT_SHA256?: string;
}) {
  const credentials = [...env.MCP_USERS];
  if (env.MCP_OWNER_ID && env.MCP_PAT_SHA256) {
    credentials.push({
      userId: env.MCP_OWNER_ID,
      tokenSha256: env.MCP_PAT_SHA256,
    });
  }
  return credentials;
}

export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule: fails startup with a readable message on bad config. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    throw new Error(
      `Invalid environment configuration:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
