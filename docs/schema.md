# Database Schema

Seven tables for a personal exercise library, collections, and workout templates, on Supabase PostgreSQL. See [product.md](product.md) for the broader vision and [deployment.md](deployment.md) for hosting.

## ER diagram

```mermaid
erDiagram
    "auth.users" ||--|| profiles : "id (FK, Supabase-managed)"
    profiles ||--o{ exercises : owns
    profiles ||--o{ collections : owns
    profiles ||--o{ workouts : owns
    exercises ||--o{ exercise_media : has
    exercises ||--o{ collection_exercises : "in"
    exercises ||--o{ workout_exercises : "in"
    collections ||--o{ collection_exercises : contains
    workouts ||--o{ workout_exercises : contains

    profiles {
        uuid id PK
        text display_name
        text avatar_url
    }
    exercises {
        uuid id PK
        uuid owner_id FK
        text name
        text visibility
        jsonb metadata
    }
    exercise_media {
        uuid id PK
        uuid exercise_id FK
        text provider
        text url
    }
    collections {
        uuid id PK
        uuid owner_id FK
        text name
        text visibility
    }
    collection_exercises {
        uuid collection_id PK_FK
        uuid exercise_id PK_FK
        int position
    }
    workouts {
        uuid id PK
        uuid owner_id FK
        text name
    }
    workout_exercises {
        uuid id PK
        uuid workout_id FK
        uuid exercise_id FK
        int position
        int sets
        int reps
        int duration_seconds
        int rest_seconds
    }
```

## Design decisions

**Prisma stayed the only migration tool.** The task asked for "Supabase migrations," which usually means the Supabase CLI's own SQL migration convention. Adopting that alongside Prisma would mean two migration systems and a second local dev stack. Instead, everything is one Prisma migration (`prisma/migrations/20261119012030_add_movestack_core_tables/`): the tables come from `schema.prisma`, and the parts Prisma can't express declaratively — RLS, triggers, the cross-schema foreign key — are hand-written SQL appended to the same generated file. This is a documented, supported Prisma pattern, not a workaround.

**RLS is defense-in-depth, not the active protection today.** Every request currently goes browser → NestJS → Postgres, with NestJS connecting via a superuser-equivalent role that bypasses RLS entirely (true of any direct Postgres connection, not a Supabase quirk). RLS matters once something — a future mobile app, a future direct Supabase client call — authenticates as `anon`/`authenticated` and skips NestJS. It's implemented fully and correctly (verified below), but don't rely on it alone while NestJS is the only caller.

**Cross-user ownership is enforced by a trigger, not RLS.** You can't link someone else's exercise into your own collection or workout. Postgres `CHECK` constraints can't reference other tables, so this needed either RLS or a trigger — a trigger was chosen because it fires for _every_ role, including NestJS's RLS-bypassing one. RLS alone would not have stopped the backend itself from making a bad insert; the trigger does.

**Visibility columns exist but aren't enforced differently yet.** `exercises.visibility` and `collections.visibility` accept `private`/`unlisted`/`public`, but every RLS policy currently treats all data as private regardless of that value, matching the brief ("treat all resources as private... even if a visibility column contains public or unlisted"). The column is there so a future social-sharing feature doesn't need a migration to add it.

**`profiles` syncs from `auth.users` via trigger, not application code.** A `handle_new_user()` trigger (`SECURITY DEFINER`) creates the matching `profiles` row automatically whenever Supabase Auth creates a user. No signup endpoint exists yet (out of scope for this task), so without this trigger, a real Supabase sign-up would leave an orphaned auth user with no profile.

**`metadata` is JSONB, constrained to be an object.** Exercise attributes (equipment, muscle groups, difficulty, tags, default prescription) vary a lot and will keep growing; a fixed column per attribute would mean a migration for every new field. A `CHECK (jsonb_typeof(metadata) = 'object')` constraint stops it from silently becoming an array or scalar. No GIN index yet — nothing filters on `metadata` contents today, and an unused index just slows down writes.

**Ownership isn't transferable.** `UPDATE` policies use the same `owner_id = auth.uid()` in both `USING` and `WITH CHECK`, so even a malicious client can't change a row's `owner_id` away from its own id.

## Local-only files — never run against Supabase

Hosted Supabase already has a real `auth` schema (`auth.users`, `auth.uid()`, the `anon`/`authenticated` roles). Plain local Postgres has none of that, so two scripts recreate a minimal stand-in purely for local testing:

| File                                  | Purpose                                                                                                                                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/prisma/local-auth-stub.sql` | Creates `auth.users`, `auth.uid()`, and the `anon`/`authenticated` roles                                                                  |
| `apps/api/prisma/local-grants.sql`    | Grants table access to `authenticated` (Supabase does this automatically on the hosted project; local Postgres has no equivalent default) |

Both are no-ops to run twice, and both must never touch the Supabase database — doing so wouldn't just be unnecessary, it would conflict with Supabase's real `auth` schema.

## Apply and test locally

```bash
cd apps/api

# One-time per fresh local database:
npm run db:local-setup
# equivalent to, in order:
#   docker exec -i movestack-postgres psql -U movestack -d movestack < prisma/local-auth-stub.sql
#   npm run db:deploy        # applies the migration
#   docker exec -i movestack-postgres psql -U movestack -d movestack < prisma/local-grants.sql
#   npm run db:seed
```

To add a new table or column later: edit `schema.prisma`, then `npm run db:migrate -- --name <change>` (uses Prisma's normal shadow-database diffing — only needed for _new_ changes; the stub/grants scripts are one-time local setup, not part of the ongoing migration flow).

### What was actually verified (not just implemented)

Run against the live local database, as two separate simulated users (`SET ROLE authenticated; SET request.jwt.claim.sub = '<user-id>'`):

- [x] Migration applies cleanly to a fresh database
- [x] Foreign keys, the composite-key uniqueness on `collection_exercises`, and cascading deletes (deleting an exercise removes its `exercise_media` rows)
- [x] RLS tested with two different authenticated users — each sees only their own exercises
- [x] Cross-user insert rejected twice: directly (inserting an exercise with someone else's `owner_id`) and indirectly (linking your collection to someone else's exercise, caught by the trigger specifically because RLS alone would have allowed it)
- [x] Ownership transfer attempt (`UPDATE owner_id`) rejected
- [x] JSONB metadata round-trips correctly; a non-object value is rejected
- [x] An exercise remains in the library after being removed from a collection
- [x] Anonymous (unauthenticated) role gets `permission denied`, not just an empty result
- [x] `updated_at` refreshes automatically on update
- [x] Invalid `visibility` value and invalid numeric values (e.g. `sets = 0`) rejected

## Security limitations and future considerations

- **RLS is unverified against the actual hosted Supabase database.** Everything above was tested locally only, per the instruction not to modify remote Supabase data without approval. Hosted Supabase's `postgres` role is also RLS-exempt (it's effectively a superuser there too), so the same "NestJS bypasses RLS" reasoning applies — but that specific behavior hasn't been directly confirmed against the live project.
- **Whether Supabase auto-grants new tables to `authenticated`/`anon`** (via its platform-level default-privilege setup) is assumed based on standard Supabase project behavior, not directly confirmed for this project. If a future direct-Supabase client gets unexpected "permission denied" errors instead of correctly-filtered results, check for missing table grants first.
- **No endpoint-level authorization exists yet** — NestJS has no auth middleware at all right now (explicitly out of scope for this task). RLS is the only access control that currently exists anywhere in the stack, and only applies to non-NestJS callers.
- **Visibility values aren't enforced differently.** When `unlisted`/`public` sharing is built, it needs new RLS policies (not just application logic) or the database-level guarantee disappears.
