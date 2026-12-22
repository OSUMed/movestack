# MoveKeep Audit — Handoff

The audit is paused, not finished. The branch is pushed and unmerged:
`feature/movekeep-final-polish`. It starts from `origin/dev` with
`feat/web-mobile-parity` (`c1b34a2`, the web code live in production) on top,
then adds three mobile-only commits.

The full report, screenshots and test scripts are kept out of git (BRANCHING.md
rule 7). In the owner's checkout they are at `docs/movekeep_audit.md` and
`docs/movekeep-audit/`.

## Before merging

- Merge `feat/web-mobile-parity` into `dev` first, since this branch is built
  on it.
- Mobile-only change, so it stops at `dev` (see BRANCHING.md).

## Completed fixes

| Commit    | Fix                                                                                                                                                                                                                                                                                                                                                                               |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `f8632df` | **Double logging.** Quick repeat taps on a check saved one log per tap; now one log per exercise at a time (`lib/inflight.ts`). **Refresh failure.** A failed refetch replaced a loaded Today with an error screen; now the day stays, with an inline retry. **Status bar.** A flat canvas strip keeps Today's rows from running under the clock.                                 |
| `15ca7ab` | **Tab bar off.** Turning it off ("Hide all") blanked the app. **Off-bar screens.** Menu rows for them did nothing, and a trimmed bar left screens unreachable. Cause: Expo Router 58 treats `href: null` as a hidden route. Off-bar tabs are now only hidden from the bar. The menu button shows whenever a default shortcut is off the bar (`menuNeeded`). Tab VoiceOver labels. |
| `757a489` | **VoiceOver.** Names no longer include SF Symbol names, and back buttons read "Back" instead of "(tabs)". **Day links.** Correct on non-today pages. **"Appearance and themes".** Now scrolls Settings. **Sign out.** A 44 pt button. **Empty Edit lists.** Say "No exercises yet." / "No collections yet." instead of "Nothing matches.".                                        |

All were verified in the iOS simulator against an isolated local stack.

## Tests at `757a489`

- **Mobile unit tests:** 320 passed.
- **Web unit tests:** 152 passed.
- **API e2e:** 23 passed.
- **Lint, typecheck, builds:** pass.
- **Pre-existing failures, not from this branch:**
  - `README.md` fails `prettier --check` (also on `dev`).
  - Two database-backed tests in `apps/api/src/practice/practice.service.spec.ts`
    fail locally. They were run on Postgres 14, not 17. This branch changes
    no API code.

## Outstanding findings

- **Settings section scroll.** On the first visit after launch, the
  Appearance/Account label lands under the header.
- **Wrong "in 14 days" ratio after backfill.** Logging practice for an
  earlier date doesn't move `exercises.tracking_started_at` back, which can
  show ratios like "5/1 in 14 days". The fix needs a migration and backfill;
  it awaits approval.
- **Theme card descriptions** are cut off at two lines. Is that intended?
- **Not yet verified at runtime (from code review):**
  - the greeting is fixed when the app process starts
  - the pull-to-refresh spinner runs on background refetches
  - the Today cascade and Weekly Journey replay
  - first paint shows every row as not done
  - `POST /practice/logs` ignores the device time zone
  - text-button hit targets, and toasts not announced by VoiceOver
  - copy inconsistencies

## Remaining audit scope (about 80%)

- **Not started:**
  - the whole web app
  - dark mode and every theme except Coastal Night light
  - Dynamic Type; small screens and iPad
  - haptics; performance
  - the API modules other than `day` and `practice`
- **Mobile screens with data:** Plan, Focus session, Analytics, exercise
  detail, create, edit and Quick add, collection detail, Past practice,
  Practice rehearsal, Quick tour.
- **Suggested order:** web, then themes and dark mode, then Dynamic Type,
  then the data-heavy mobile screens, then the unverified findings above.
