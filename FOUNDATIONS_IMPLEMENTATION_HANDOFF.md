# Foundations v1.0 — Implementation Handoff

Worktree: `movestack-foundations-wt`, branch `feat/foundations` (rebased on `origin/dev` at `d2b7605`, which includes Codex's Plan Workspace).
Status: **Shipped.** Merged to `dev` (6adb851), `main` (ef9efe3) and `deploy` (7f5b7fd); API live on Render; installed on the owner's iPhone. Installation stays opt-in (Settings), and nothing has been installed into any account yet.

## 1. Product requirements (from the spec)

- Optional starter pack. Nothing is installed until the user explicitly asks. Existing accounts and production data are never auto-populated.
- 14 Foundation Collections. Each has a stable key, a priority (1-5) and a weekly target (1).
- A curated exercise inventory, reconciled against the user's library:
  - Reuse existing exercises by ID.
  - Flag ambiguous matches; never merge them silently.
  - No fabricated references or video URLs.
- 16 workouts: 14 dedicated ones, plus "Hip & Pelvis — Warm-up" and "Hip & Pelvis — Maintenance", which cover several collections.
- Install is versioned, idempotent and transactional, supports dry run, and preserves user modifications.
- Integrations:
  - Suggested Workouts: up to 3, each with a reason. Workouts already scheduled this week are excluded. Coverage counts completed logs only.
  - Analytics: a Foundation Coverage section ("8 of 14", per-collection status, recommended workouts).
  - Plan: a Foundations group or filter in the browser.
- Out of scope: progression, rehab prescriptions, cardio, AI, and a pack marketplace or editor.

## 2. Schema change — please review

The only schema change is a `metadata` JSON column on `collections` and `workouts`, mirroring the one `exercises` already has. No new tables, so no new RLS policies are needed. Existing ownership triggers already cover every link the installer writes, because it only links the owner's own rows.

`apps/api/prisma/schema.prisma`:

```prisma
model Collection {
  ...
  /// Flexible attributes, e.g. `foundation` (starter-pack classification:
  /// stable key, priority weight, weekly target). See docs/schema.md.
  metadata    Json     @default("{}")
  ...
}

model Workout {
  ...
  /// Flexible attributes, e.g. `foundation` (the starter-pack workout's
  /// stable key and the Foundation collections it covers).
  metadata    Json     @default("{}")
  ...
}
```

`apps/api/prisma/migrations/20261129000000_add_collection_workout_metadata/migration.sql`:

```sql
ALTER TABLE "collections" ADD COLUMN "metadata" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "workouts" ADD COLUMN "metadata" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "collections" ADD CONSTRAINT "collections_metadata_is_object_check" CHECK (jsonb_typeof("metadata") = 'object');
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_metadata_is_object_check" CHECK (jsonb_typeof("metadata") = 'object');
```

Notes for the reviewer:

- **Hand-written migration.** `prisma migrate dev`'s shadow DB has no `auth` schema, so it fails here. `migrate diff` also can't introspect the cross-schema FK. The migration was applied to the local DB (port 5544) and the columns and constraints were verified through `information_schema`. In production it is applied by `prisma migrate deploy` during the Render build, as usual.
- **Additive and backward compatible.** `NOT NULL DEFAULT '{}'` backfills existing rows. Existing collection and workout endpoints return the column automatically, as an extra field. No existing request schema accepts `metadata` for collections or workouts, so user edits cannot wipe it.
- **Why JSON metadata, not a `foundation_*` table.** It matches the existing `exercises.metadata` pattern, and installed content stays ordinary user content: the user can rename it, edit it or delete it. A dedicated table is worth considering only if packs become a real product surface, which is out of scope.
- **`docs/schema.md` was not updated.** `docs/` is outside git and not in this worktree. Whoever owns docs should add the two columns and the `foundation` shapes below.
- **One small code change outside the module.** `logDay` in `practice.service.ts` is now `export`ed (no behavior change), so coverage uses exactly the same "which day does a log count for" rule as practice stats.

### Metadata contracts the pack writes

```ts
// collections.metadata.foundation
{ pack: 'foundations', key: string, priority: number, weeklyTarget: number,
  version: '1.0', installedExerciseKeys: string[] }  // every key the pack ever added

// workouts.metadata.foundation
{ pack: 'foundations', key: string, collections: string[], version: '1.0' }

// exercises.metadata (existing column), new exercises:
{ foundationKey: string, source: 'MoveStack Foundations v1.0',
  tags: ['foundations'], equipment?: string[] }
// Reused exercises: only `foundationKey` is merged in; everything else is untouched.
```

Checked: mobile `exercise-edit.tsx` spreads `...exercise.metadata` on save, and web only writes metadata on create. So `foundationKey` survives normal edits.

## 3. API

Module `apps/api/src/foundations/`, registered in `app.module.ts`. All routes are authenticated (`@CurrentUser`).

| Route                             | Body / query                                                              | Returns                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `GET /foundations/status`         | none                                                                      | `{installed, installedVersion, availableVersion, collectionCount, totalCollections}`                                         |
| `POST /foundations/install` (200) | `{dryRun?: boolean, resolutions?: Record<exerciseKey, uuid \| 'create'>}` | `InstallReport` (actions per exercise, collection and workout, plus a `summary`)                                             |
| `GET /foundations/overview`       | `?timezone=`                                                              | `{installed, today, weekStart, covered, total, collections: CollectionCoverage[], recommendations: WorkoutRecommendation[]}` |

### Install semantics

1. **Plan, then apply.** A dry run and the real install use the same `plan()` code, so they agree. The real install runs inside one transaction holding the per-owner `profiles ... FOR UPDATE` lock (the same pattern as Plan and Day), with a 30s timeout.
2. **Exercise matching, most certain first.** Each pass excludes exercises already claimed by an earlier pass:
   1. An existing `foundationKey` (installed before; survives renames).
   2. A curated alias or the same normalized name, which gives `reuse`.
   3. A `resolutions[key]`: a chosen exercise id gives `reuse`; `'create'` gives `create`.
   4. Otherwise `create`. If there is a near-miss (token overlap of 0.6 or more), it is reported in `flagged` and **not merged**.
3. **Collections** are found by `metadata.foundation.key`.
   - Missing ones are created with members in data order.
   - Existing ones only receive pack exercises not already in `installedExerciseKeys`. So members the user removed are never re-added.
   - The user's name, description and priority/target edits are kept.
4. **Workouts** are created if missing and never rewritten once installed.
5. **Rerunning** is a no-op: all summary counts are 0.

### Coverage and recommendations

- **Week.** Monday start on the behavioral day, matching `date_trunc('week')` and practice stats. `today` comes from `DayService`.
- **Coverage.** A collection is covered when the number of distinct practice days this week from its _current_ members is at least `weeklyTarget`. Every PracticeLog row is a completion, so plan items and Today items never count. One exercise covers every Foundation collection it belongs to.
- **Workout coverage is derived, not static.** Which Foundation collections a workout covers is computed from its _current_ exercises and their _current_ Foundation memberships, not from `metadata.foundation.collections`. A user who edits a workout's exercises gets accurate `scheduled` flags and recommendations. Candidates are still limited to Foundation-tagged workouts, so a large personal routine can't outrank the targeted ones.
- **`scheduled`.** True when the rest of this week's plan holds a member exercise, the collection, or a Foundation workout whose current exercises cover it. Scheduling lowers urgency but never counts as coverage.
- **Recommendations** (`recommendWorkouts` in `foundations.util.ts`):
  - Each carries `exerciseIds` (current, in order), so clients can add it to Today without another request.
  - At most 3. Workouts planned anywhere this week are excluded, as are workouts with 0 exercises.
  - Picks are greedy for breadth: each pick must reach an uncovered collection that earlier picks didn't.
  - Urgency = `priority*10 + min(idleDays,28)/4`, halved if scheduled.
  - Reason text:
    - "X - high-priority foundation awaiting practice" when the collection was never practiced and its priority is 5 or more.
    - Otherwise "A and B not yet covered this week".

**Reuse by other modules.** `FoundationsModule` exports `FoundationsService`, so the planned MCP module can import the module and call `status`, `install` and `overview` directly. No extra abstraction was added.

## 3b. Mobile

Everything installed is ordinary content: the existing collection, workout, Today and Plan interactions all apply.

- **Settings** ([FoundationsSettings.tsx](apps/mobile/components/settings/FoundationsSettings.tsx), below the Starter Library card, same card style):
  - "Review Foundations" runs a dry run and shows a one-line summary ("Adds 14 collections and 16 workouts. Reuses 23 of your exercises and adds 42 new exercises.").
  - Each flagged near-match gets "Keep separate" (default) or "Use &lt;existing&gt;" chips. Picks are sent as `resolutions`.
  - "Install Foundations" then installs. Once installed, the card shows "Version 1.0 is in your library".
- **Analytics** ([FoundationCoverage.tsx](apps/mobile/components/foundations/FoundationCoverage.tsx), below "Individual exercises"; renders nothing until installed):
  - "Foundations · N of 14", a progress bar, then "Needs attention": the top 3 uncovered, ordered unplanned first, then priority, then idleness.
  - Each row shows a one-line status and opens the existing `/analytics/exercises?collectionId=` drill-down.
  - "All 14 foundations" expands the full list.
  - "Suggested workouts" lists the recommendations.
- **Today** ([index.tsx](<apps/mobile/app/(tabs)/index.tsx>)):
  - Recommendations join the existing collapsed "Suggested for you" list, above the exercise suggestions. The header count reads e.g. "2 workouts · 4 exercises".
  - "Add" puts the workout's exercises on Today through the existing `addToToday`.
  - A workout whose exercises are all already on Today is hidden.
  - Analytics and Today share one row component ([FoundationWorkoutRow.tsx](apps/mobile/components/foundations/FoundationWorkoutRow.tsx)), so there is one recommendation interface, not two.
- **Plan** ([PlanBrowser.tsx](apps/mobile/components/plan/PlanBrowser.tsx)):
  - A "Foundations" root section under "Suggested Exercises", shown only once installed.
  - It lists Foundation collections (priority first), then Foundation workouts.
  - The rows are the existing `PlanEntityRow`, so drag-to-day, nested inspect, "Add to …", "Choose date" and the context menu all work unchanged. Root search already finds them as ordinary collections and workouts.
- **Data plumbing:**
  - [useFoundations.ts](apps/mobile/hooks/useFoundations.ts) provides status, overview and the install mutation.
  - The overview is keyed under `['practice', ...]` like analytics, so a log or undo refreshes it. A real install invalidates exercises, collections, workouts, practice and analytics.
  - Pure helpers and tests are in [foundations.ts](apps/mobile/lib/foundations.ts).
  - The shared web types gained optional `metadata.foundation` on `Collection` and `Workout`.
- **Plan invalidation:** every successful Plan mutation (create, move, reorder, remove, clear, copy-day) also invalidates the overview, through the shared `settle` in [usePlan.ts](apps/mobile/hooks/usePlan.ts).

## 4. File map

| File                                                                                                    | Purpose                                                                                                           |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/foundations/foundations.data.ts`                                                          | Pack content: 14 collections, 65 exercises (with aliases to the owner's library), 16 workouts. Version constants. |
| `apps/api/src/foundations/foundations.util.ts`                                                          | Pure logic: name normalization and matching, `recommendWorkouts`, `weekStart`                                     |
| `apps/api/src/foundations/foundations.service.ts`                                                       | `status`, `install` (plan and apply), `overview`                                                                  |
| `apps/api/src/foundations/foundations.controller.ts`, `foundations.module.ts`, `foundations.schemas.ts` | HTTP and Zod                                                                                                      |
| `apps/api/src/foundations/*.spec.ts`                                                                    | Tests (see below)                                                                                                 |
| `apps/api/prisma/schema.prisma` and the migration                                                       | See section 2                                                                                                     |
| `apps/api/src/practice/practice.service.ts`                                                             | `logDay` exported                                                                                                 |

## 5. Testing and verification

Run against the local DB:

```
DATABASE_URL=postgresql://movestack:movestack@localhost:5544/movestack TZ=UTC
```

The DB needs `ALTER DATABASE movestack SET timezone TO 'UTC'` for two existing practice tests.

For the root check in this worktree (no `.env` files), use placeholder public values. No secrets are needed: `SUPABASE_URL=https://test.supabase.co NEXT_PUBLIC_API_URL=http://localhost:3001`.

- **Root `npm run check`:**
  - Format, lint, typecheck and tests pass in every workspace: API 150/150, mobile 265/265 (1 skipped), web 105/105. Lint has 0 errors; the 4 warnings are in untouched web files and were already there.
  - The API build passes.
  - `next build` fails in this worktree only, because its `node_modules` is a symlink into another worktree and Turbopack won't resolve `next` through it. Rebuilt in a throwaway worktree with a real `npm ci` (and placeholder `NEXT_PUBLIC_SUPABASE_*`), it passes.
- **`npm run test:e2e`:** 15/15. [foundations.e2e-spec.ts](apps/api/test/foundations.e2e-spec.ts) runs the full stack over HTTP (real guard, validation pipe and local DB) and covers:
  - 401 on all three routes without a token.
  - 400 on a bad `dryRun`, a bad resolution id, and a bad timezone.
  - Dry run, then install, then status and overview.
  - Rejecting another user's exercise as a resolution.
  - Per-owner isolation.
- **Not verified visually.** Mobile UI is covered by typecheck, lint and unit tests only. The simulator dev client is stale, so the first visual check is on the owner's iPhone, using their real data.
- **`foundations.service.spec.ts`** covers:
  - Dry run writes nothing.
  - A fresh install creates 14 collections, 16 workouts and all memberships.
  - A rerun produces all-zero counts.
  - A rename, a removed member and an emptied workout all survive a rerun.
  - Reuse keeps the name, notes, metadata, logs and existing memberships.
  - A near-miss is flagged, not merged.
  - Coverage counts logs only (a planned collection stays uncovered).
  - A planned workout is never recommended.
  - A rebuilt workout's coverage follows its current exercises.
- **Real-data dry run.** Done locally with a throwaway test user, against the owner's 71 exercise names from `data/exercise-practice-review.json`:
  - Reuse 23, create 42, flagged 1 ("Bent-knee calf raises" vs. "Calf Raises"). Correctly not merged; the user decides.
  - 14 collections, 16 workouts and 66 memberships would be created.
  - All 23 reuse pairs were reviewed by name and look right. For example: Deadbugs → Dead bugs, Ankle Rocks → Knee-to-wall, Shoulder CARS → Active shoulder rotation, Single-Leg RDL → Supported single-leg RDL.

## 6. Review decisions (owner, 2026-11-28)

1. Keep the 0.6 near-match threshold for the MVP.
2. Reuse the existing Single-Leg RDL. Don't create a supported variation. This is already the behavior, through a curated alias.
3. Keep Bent-knee Calf Raises separate from Calf Raises. This is already the default: it's flagged, and "Keep separate" is preselected in Settings.
4. Keep the JSONB metadata architecture. No new tables or pack-management infrastructure.
5. No dedicated priority editor. Priority lives in `metadata.foundation.priority`, and the existing collection editing doesn't expose it.
6. Do not deploy or install into production until explicitly authorized.

## 7. Next steps

1. The owner installs Foundations from Settings and evaluates it with their own library, then iterates from real usage.
2. `docs/schema.md` (outside git): add the two `metadata` columns and the `foundation` shapes from section 2.

## 8. Current checkpoint

Shipped (see Status). Production checks after the Render deploy: `/health` and `/ready` return 200 and the three `/foundations` routes return 401 without a token. The migration was applied by Render's build (`prisma migrate deploy`); the build going live implies it succeeded, and the Settings card's status call is the first real end-to-end confirmation.

iPhone build: Release, built from this worktree with a copied (gitignored) `ios/` project and `.env.local`.
