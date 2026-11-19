-- ============================================================================
-- LOCAL DEVELOPMENT ONLY. Never run this against Supabase.
--
-- Hosted Supabase already owns a real `auth` schema (auth.users, auth.uid(),
-- the `anon`/`authenticated` roles, ...). Plain local Postgres has none of
-- that, so the main migration (which references auth.users and auth.uid())
-- can't apply to a fresh local database without this stand-in.
--
-- Run once per fresh local database, BEFORE applying migrations:
--   docker exec -i movestack-postgres psql -U movestack -d movestack \
--     < apps/api/prisma/local-auth-stub.sql
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS auth;

CREATE TABLE IF NOT EXISTS auth.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE, -- matches the real auth.users, and lets tests upsert by email
  raw_user_meta_data JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Supabase's actual auth.uid() reads the user id out of the request's JWT.
-- Locally we fake that by reading a session variable, set per-connection with:
--   SET request.jwt.claim.sub = '<some-user-uuid>';
CREATE OR REPLACE FUNCTION auth.uid()
RETURNS UUID
LANGUAGE sql STABLE
AS $$
  SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

-- Supabase's two standard client roles. RLS policies in the main migration
-- are written `TO authenticated`, so switching into this role (via SET ROLE)
-- is what actually makes RLS apply to a session — see docs/schema.md.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO authenticated;
-- No grants to anon: combined with RLS, this means anonymous sessions get a
-- hard "permission denied" rather than relying on RLS alone.

-- Applied again after each migration (new tables aren't covered retroactively),
-- see prisma/grant-authenticated.sql.
