# MoveStack V1 — Unified Goals: Implementation Handoff

Branch: `feat/foundations` (worktree `movestack-foundations-wt`). Pushed to `dev` after each verified phase. Nothing is deployed to production until the owner authorizes it.

## 1. Product rules (owner spec, condensed)

- **Shared attributes.** Exercises and collections (ordinary and Foundation) share Weekly Target (0–7), Priority (0–5) and Active/Sleeping.
- **Frequency is removed.** Cadence, due status and consistency are derived from the weekly target.
- **Completion.** Exercises are the atomic unit. A collection's target is satisfied by distinct practice days of its current member exercises, capped at the target. There are no synthetic logs.
- **Goals are additive.** One completion can advance an exercise goal and every active collection it belongs to.
- **Weekly progress.** Denominator = sum of positive targets of active entities. Numerator = completed units, capped per goal. Priority never affects progress. Scheduling never counts.
- **Sleep never cascades.** Sleeping an exercise or a collection only suspends that entity's own goal and recommendations, and keeps its configuration.
- **Collection deletion is non-destructive to exercises.** It deletes the memberships and that collection's plan items. Exercises, history and other memberships stay.
- **Foundations are ordinary collections with curated defaults:** target 1, active, priority from the pack. Ordinary collections default to target 0. Installing never silently recreates deleted collections.
- **Exercises screen:** Library | Edit × Exercises | Collections, an Add menu (exercise or collection), and an inline Edit for collections.

## 2. Audit findings (before changes)

- **Frequency is spread across ~27 files.** The core is `api/src/practice/scheduling.util.ts` (FREQUENCY_CONFIG: due-after days, expected 14/28) and `practice.service.ts` (stats and analytics). Clients: web exercise form, edit page, bulk edit, practice controls and tour; mobile exercise-edit, BulkEditView, ExerciseRow, PlanBrowser and library.ts. MCP describes "frequency" in analytics.
- **Collection sleep cascades today. Conflict with the spec; fixed in Phase 1.** Migration `20261128070000_collection_sleep` added `exercises.collection_sleeping`, maintained by triggers. The API fakes `archivedAt` from it in the exercises list, plan, practice and analytics. Phase 1 removes the column, triggers and fake.
- **Foundation target and priority live in `collections.metadata.foundation`.** They move to real columns.
- **Weekly progress is computed client-side.** `weeklyGoal` sums exercise targets, including sleeping ones, which is a bug under the new rules. Foundation goals were added client-side in `lib/foundations.ts`.
- **Analytics collection scoring** averages member-exercise fulfillment, with an implicit "5 a week" fallback. It moves to the collection's own weekly target.

## 3. Decisions

- **Schema (migration `20261129020000_unified_goals`):**
  - `collections.weekly_target int default 0` and `collections.priority int default 3` (the exercise default), with CHECK constraints.
  - Foundation metadata target and priority are copied into those columns, then removed from metadata.
  - Drop `exercises.frequency`.
  - Drop `exercises.collection_sleeping` plus its triggers and function.
  - `collections.sleeping` and `exercises.archived_at` remain the Sleep flags.
- **Cadence from the weekly target:**
  - Expected over 14 days = target × 2; over 28 days = target × 4.
  - Days until due again: target 1 → 7, 2 → 3, 3–4 → 2, 5–7 → 1.
  - Target 0 means no goal and never due.
- **Counting units:**
  - An exercise goal counts completions this week (existing semantics).
  - A collection goal counts distinct practice days.
- **One calculation of collection week progress** in the API, reused by weekly goals, Foundation Coverage, Analytics and recommendations.
- **Collection deletion** removes all plan items targeting that collection.
- **Foundations install:** missing collections are created only on the first install. Reruns only add new exercises to collections that still exist.

## 4. Phases and status

| Phase | Scope                                                                                                                                                                                                                                                    | Status                                                                                                          |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 1     | Schema migration; API: frequency removal, target-based cadence, collection attributes, no Sleep cascade, deletion semantics, shared collection progress (`GET /practice/collection-progress`), Foundations on columns, analytics on targets, MCP wording | **done**: commit `ea4bb03` (local, not pushed). Clean-copy verify: tsc, eslint, 146 unit and 21 e2e (incl. MCP) |
| 2     | Mobile: weekly progress from API goals; Library/Edit × Exercises/Collections; Edit Collections inline; Add menu; Weekly Target stepper replaces Frequency; detail screens show target/priority/state/progress; delete copy; Plan collection blocks       | **done**: `c3249c7`, `f2bf4fe`                                                                                  |
| 3     | Recommendations: goal-driven `suggestionsFor` (outstanding collection/exercise goals, breadth, priority, recency; priority 0 / Sleep exclusions; discretionary when all met)                                                                             | **done**: `4dcf5ba`                                                                                             |
| 4     | Web: remove frequency UI; collection target/priority/Sleep in the collection form; deletion copy                                                                                                                                                         | **done**: `6708fd1` (frequency removal landed in `c3249c7`)                                                     |
| 5     | Backup (owner runs SQL), deploy (owner approval), personal configuration SQL, phone/simulator build after the API is live                                                                                                                                | **waiting on owner**                                                                                            |

### Phase 1 API contract changes clients must follow

- **Exercises:**
  - No `frequency` and no `independentlySleeping`.
  - `archivedAt` is the exercise's own Sleep only.
  - Bulk update takes `targetPerWeek` in place of `frequency`.
- **Practice stats rows:** add `name` and `sleeping`, drop `frequency`. Sleeping exercises have no due/expected values.
- **Collections:** expose `weeklyTarget`, `priority` and `sleeping`, and create/update accept them.
- **`GET /practice/collection-progress?date&timezone`:** returns `[{id, name, weeklyTarget, priority, sleeping, foundationKey, exerciseIds, weekDays, practicedToday, lastPracticed}]`.
- **Analytics:**
  - Exercises: `targetPerWeek` replaces `frequency`.
  - Collections: add `weeklyTarget`, `priority`, `sleeping`, `expected`, `activeDays` and `previousActiveDays`. `score` is null without an active goal.
  - Sleeping collections are hidden unless `includeArchived`.
- **Foundations overview:** coverage rows add `sleeping` and `active`. `total` counts active goals only.

## 5. Production notes

- **Before deploying Phase 1:** back up with the SQL in the owner message (copies tables into a `backup_pre_v1` schema).
- **Personal configuration (owner only), after deploy:**
  - Exercise targets → 0.
  - Foundation collections: target 1, active.
  - Ordinary collections: target 0.

## 6. Verification (clean copy, real install)

- **API:** prettier, tsc and eslint are clean; 146 unit and 21 e2e tests pass, MCP included; `nest build` succeeds.
- **Web:** eslint clean (4 old warnings); 107 tests pass; `next build` (static export) succeeds.
- **Mobile (worktree):** tsc and eslint clean; 284 tests pass.

## 7. Known limitations (V1)

- **Planned items and suggestions:** suggestions don't yet lower urgency for things already planned later in the week. Foundation workout suggestions still exclude workouts planned this week.
- **No lifecycle history:** current-week progress uses current settings. Sleeping mid-week removes that goal from this week's total too, which is acceptable per the spec.
- **Mobile can't ship ahead of the API:** mobile builds must not reach the phone before the API deploy, because they need `/practice/collection-progress` and the new fields.
