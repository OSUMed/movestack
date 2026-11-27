# Database Schema

Ten tables for a personal exercise library, collections, workout templates, and daily practice tracking, on Supabase PostgreSQL. See [product.md](product.md) for the broader vision and [deployment.md](deployment.md) for hosting.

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
    exercises ||--o{ practice_logs : "completed via"
    exercises ||--o{ today_items : "scheduled via"
    collections ||--o{ collection_exercises : contains
    workouts ||--o{ workout_exercises : contains
    profiles ||--o{ practice_logs : owns
    profiles ||--o{ today_items : owns
    profiles ||--o{ practice_requests : owns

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
        int priority
        int target_per_week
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
    practice_logs {
        uuid id PK
        uuid owner_id FK
        uuid exercise_id FK
        timestamptz performed_at
    }
    today_items {
        uuid id PK
        uuid owner_id FK
        uuid exercise_id FK
        date scheduled_for
        int position
    }
    practice_requests {
        uuid owner_id PK_FK
        uuid id PK
        jsonb exercise_ids
        jsonb log_ids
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

## Practice tracking (added in `20261119051500_practice_tracking`)

**`practice_logs` is append-only history, never a counter.** Each row is one completion. Multiple completions of the same exercise on the same day are allowed and all preserved - "how many times today" is a `COUNT(*)` over this table, not a column anywhere. Deleting a specific log (undo) only removes that one row.

**`today_items` is the schedule, independent of completion.** Scheduling an exercise for today doesn't complete it, and completing an exercise doesn't require scheduling it first - these are two separate tables with no foreign key between them, matching the brief's requirement to keep "what I planned" and "what I did" independent. The `@@unique([ownerId, scheduledFor, exerciseId])` constraint is what actually prevents double-scheduling; the service also checks before inserting, but the constraint is the real guarantee.

**`practice_requests` exists only for bulk-completion idempotency.** A client-supplied `requestId` plus the sorted exercise-id list is the idempotency key: replaying the same request returns the original log ids instead of creating duplicates, and replaying the same id with a _different_ exercise set is rejected rather than silently doing something else. Reused even after an undo (rows are never deleted), so replaying an old request can't resurrect a log the user explicitly removed.

**Ownership is a trigger here too, for the same reason as `collection_exercises`.** `enforce_practice_owner()` checks that `exercise_id` belongs to `owner_id` before any insert/update on `practice_logs` or `today_items` - RLS alone wouldn't stop NestJS's own RLS-bypassing role from inserting a log against someone else's exercise.

**`priority` and `target_per_week` live on `exercises`, not a separate config table.** They're exercise-level settings (not per-log or per-schedule), so they follow the same pattern as `visibility`: a plain column with a `CHECK` constraint (`priority BETWEEN 1 AND 5`, `target_per_week BETWEEN 0 AND 7`), not a new table.

## Due Today and 14/28-day adherence (added in `20261119060000_practice_scheduling`)

**`exercises.frequency` is one of six fixed strings, not a free-form number.** `daily`, `every_other_day`, `three_per_week`, `two_per_week`, `weekly`, `as_needed` - enforced by a `CHECK` constraint. It's nullable: exercises with no explicit frequency (imported data, or anything created before this feature) fall back to a value derived from `target_per_week` at read time (`frequencyFromTargetPerWeek()` in `apps/api/src/practice/scheduling.util.ts`). That fallback never writes back to the row, so existing imported data is untouched.

**`every_other_day` is its own frequency, not a rounded weekly number.** Its real cadence is 7 completions per 14 days, which doesn't correspond to any whole number of completions per single week - representing it as its own case (rather than squeezing it into `target_per_week`) is what makes that cadence expressible at all.

**`tracking_started_at` is set once, by trigger, and never reset.** `set_tracking_started_at()` fires after every `practice_logs` insert and only writes the column when it's still `NULL`. There's deliberately no corresponding `DELETE` trigger - undoing or otherwise removing every log for an exercise does not un-set when tracking began, matching the brief ("persist it once established"). Before this column is set, status is `not_started`, never `needs_attention`: a never-completed exercise can still be Due Today, but it can't be "behind" a target it hasn't had a chance to meet yet.

**Due/adherence/status math lives in one pure module, not in SQL.** `scheduling.util.ts` has no database dependency at all - `isDueToday()`, `adherenceTargets()`, and `practiceStatus()` are plain functions over already-localized `YYYY-MM-DD` strings (the one SQL-side `AT TIME ZONE` conversion in `practice.service.ts`'s stats query happens once per row, before these functions ever run). This is what makes the grace-period math - which has to handle three different phases over 28 days - something that's actually practical to unit test exhaustively.

**The 14/28-day "expected" target is one formula, not three branches.** Capping elapsed tracking days at 14 (and separately at 28) before scaling produces exactly the three phases the brief describes - proportional during the first 14 days, a full 14-day target with a still-scaling 28-day one during days 15-28, and both full after day 28 - without an `if` for each phase. See the comment on `adherenceTargets()` for the derivation.

**Adherence counts distinct practice _days_, not raw completions.** `practice.service.ts`'s stats query now returns both `count14`/`count28` (raw log counts, kept for the existing "this week" display) and `days14`/`days28` (`COUNT(DISTINCT ...::date)`), per the brief's "multiple completions on one day count as one practice day." Only the distinct-day counts feed `practiceStatus()`.

## Daily lifecycle (added in `20261127150000_add_daily_lifecycle`)

**A behavioral day is not a calendar day.** It runs from the owner's reset hour (`profiles.day_reset_hour`, 0-23, default midnight) to the next day's reset, in `profiles.timezone`. With a 5 AM reset, a completion at 2 AM Saturday counts for Friday. All boundary rules live in one pure module, `apps/api/src/day/day.util.ts`, unit-tested across daylight-saving gaps and overlaps; clients never compute the day themselves, they ask `GET /day`.

**`daily_sessions` holds one row per owner per behavioral day,** unique on `(owner_id, behavioral_date)`. Status is derived, never stored: no `started_at` = `not_started`, `ended_at` set = `completed`, otherwise `active`. A row can exist before the day starts (to hold an extension). A day the user never ended is simply left as it was - no shutdown time is invented - and the next day begins at the reset.

**`extended_until` is a one-time extension,** capped at 12 hours past the scheduled reset so the next day always still starts (later) and two days can never overlap. The current day also never moves back before the latest started day, so changing the reset hour or the timezone can't reopen an older day.

**`practice_logs.behavioral_date` freezes which day a completion counted for.** The API writes it when the log is created, so changing the reset hour later never moves past progress. It's `NULL` for every log written before this migration (no backfill: the owner's historical timezone is unknown) and for logs written before any lifecycle-aware client has reported a timezone. Stats fall back to the old calendar-day calculation for those rows (`logDay()` in `practice.service.ts`), so existing numbers are unchanged.

**Lifecycle changes share PracticeService's per-owner row lock,** so a completion and a shutdown racing from two devices always see one consistent current day. End, reopen, and extend name the day they target and get `409` if it has already reset. The server does not yet block completions on a not-started or completed day: older deployed clients keep working, and newer clients gate the Complete button themselves.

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

Practice tracking, additionally verified (`apps/api/src/practice/practice.service.spec.ts`, plus a real-browser smoke test against this local database with a real Supabase-issued session):

- [x] Multiple completions of the same exercise on the same day are all preserved
- [x] Undo removes exactly the one log it targeted, not other history for that exercise
- [x] Bulk-complete is idempotent: replaying the same request id returns the original logs; replaying it with a different exercise set is rejected
- [x] Duplicate `today_items` scheduling is rejected
- [x] Reorder persists positions and rejects a reorder whose exercise-id set doesn't match what's actually scheduled
- [x] Cross-user: can't log, schedule, or reorder against another user's exercises or today items
- [x] 14-day/28-day aggregate counts computed correctly across local-timezone day boundaries
- [x] Browser smoke test: select exercises in the library → add to Today → drag-and-drop reorder → complete → refresh (completion and order persist) → undo → library counts update correctly

## Security limitations and future considerations

- **RLS is unverified against the actual hosted Supabase database.** Everything above was tested locally only, per the instruction not to modify remote Supabase data without approval. Hosted Supabase's `postgres` role is also RLS-exempt (it's effectively a superuser there too), so the same "NestJS bypasses RLS" reasoning applies — but that specific behavior hasn't been directly confirmed against the live project.
- **Whether Supabase auto-grants new tables to `authenticated`/`anon`** (via its platform-level default-privilege setup) is assumed based on standard Supabase project behavior, not directly confirmed for this project. If a future direct-Supabase client gets unexpected "permission denied" errors instead of correctly-filtered results, check for missing table grants first.
- **No endpoint-level authorization exists yet** — NestJS has no auth middleware at all right now (explicitly out of scope for this task). RLS is the only access control that currently exists anywhere in the stack, and only applies to non-NestJS callers.
- **Visibility values aren't enforced differently.** When `unlisted`/`public` sharing is built, it needs new RLS policies (not just application logic) or the database-level guarantee disappears.
