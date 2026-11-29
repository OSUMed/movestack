# Mobile Plan Workspace — Implementation Handoff

Living document. Update at each milestone and before any architectural change.
Branch: `feat/mobile-plan-workspace` (from `origin/dev` @ `b7941f1`).

## 1. Product requirements

Source spec: "MoveStack — Mobile Plan Workspace" (pasted by the owner in the
Claude Code session, 2026-11-28, also supplied in this conversation as
`d4fb9d4a-b2f2-42ab-8a61-00ec2a729a4e/Pasted text.txt`). Summary of the non-negotiables:

- One screen, two simultaneously visible panes: an upper hierarchical
  browser + inspector (Suggested Exercises, Collections, Workouts, unified
  search) and a lower date-based Kanban board (horizontally scrolling day
  columns, ~2 columns + a glimpse visible, 5-day horizon, prev/next/Today).
- A vertically draggable divider between them with three snaps (upper
  65 / 50 / 35 %), spring settle, haptic on snap change, accessible
  alternative, default Balanced, persisted.
- Drag from browser rows down onto a day (creates an assignment; source
  stays). Drag board cards between days (moves). Reorder within a day.
  Floating overlay above both panes, destination highlight, insertion line
  for same-day reorder, cancel animates back, horizontal edge auto-scroll.
- Long-press context menus, context-sensitive (Add to Today/Tomorrow/
  selected day, Choose date…, Browse contents, View details; for cards:
  Move to Today/Tomorrow, earlier/later one day, Move to date…, Also
  schedule on…, View details, Remove). Hide redundant actions.
- Long press is never the only path: inspector has explicit Schedule
  actions; cards/rows expose accessibility actions.
- Functional color context (neutral canvas, theme accents), Lora only for
  the compact page heading, Inter elsewhere. No backend changes.
- Optional (adopted, lightweight): tap a day header to make it the selected
  destination; menus and inspector then offer "Add to <that day>".

Acceptance criteria: section 14 of the spec (browse/inspect, direct
manipulation, contextual actions, resizing, reliability).

## 2. Architecture decisions

- **Single screen, no nested navigator.** The upper pane keeps its own
  view stack in React state (`BrowserView` union, mirrors web `LeftView`)
  plus a per-view scroll-offset map, restored via `contentOffset` on
  remount. Rejected: a nested expo-router stack inside the pane (would
  fight the tab navigator, can't keep the board visible).
- **Board geometry is arithmetic, not per-column measurement.** Columns
  have a fixed width/gap/padding and cards a fixed height, so hit testing
  is pure math on the UI thread from: board rect (measured once per drag
  with Reanimated `measure` and refreshed during movement for keyboard/layout changes), horizontal scroll offset (shared value), and
  per-column vertical scroll offsets (shared value map). Rejected:
  measuring every column/card with `measureInWindow` on layout (async,
  stale after scroll, JS-thread).
- **One drag controller** (`PlanDragProvider`) owns all drag shared values,
  the floating overlay, hit testing, auto-scroll and drop dispatch. Drag
  handles only start/update/finish it. Both drag workflows (library→board,
  board→board) go through it.
- **One scheduling service** (`usePlanScheduler`) wraps the existing
  optimistic `usePlan` mutations (ported 1:1 from web) and adds duplicate
  guards, toasts and Undo. Drag drops, menus, inspector buttons and
  accessibility actions all call it.
- Existing infra reused: `ContextMenuTrigger`/`openAnchoredMenu` (Ivy-style
  menus), `toast` with Undo, `haptics`, `QuietSurface functional`,
  `todaySuggestions` (Today's recommendation rules), `useExercises`,
  `useCollections`/`useCollection`, `useExercise`, `practiceHistory` date
  helpers, zustand `persist` + AsyncStorage for the split preference.
- The board and inspector replace the original Add sheet. Card removal uses
  the shared context menu so it does not compete with horizontal board scrolling.
- New mobile read-only `useWorkouts`/`useWorkout` (mobile had no workouts);
  same endpoints/query keys as web.

## 3. Gesture architecture

- Activation regions: row/card body = Pressable (tap inspect, long press
  menu via `ContextMenuTrigger`); grip handle = RNGH `usePanGesture`
  (minDistance 2) that starts a drag; divider = its own pan; board
  background = native horizontal ScrollView; column = native vertical
  ScrollView. Release uses the last tracked pan location and treats a cancelled
  recognizer as an invalid drop.
- While a drag is active, all pane ScrollViews get `scrollEnabled={false}`
  (JS state flipped twice per drag). Grips also block their enclosing native
  scroll recognizers so a gesture starting on the body can remain a scroll.
- Coordinates: RNGH `absoluteX/Y` (relative to the full-window
  GestureHandlerRootView). Overlay is positioned in the screen root by
  subtracting the root's measured page origin.
- Hit test (worklet `hitTest`): column = floor((x − board.pageX − PAD +
  scrollX) / (COL_W + GAP)); valid only inside the board rect and within
  column bounds. Same-day insertion index from y − (board.pageY +
  HEADER_H) + colScroll[col], divided by (CARD_H + CARD_GAP).
- Auto-scroll: `useFrameCallback`, only while dragging and within EDGE px
  of the board's left/right edge, fixed max speed scaled by depth,
  `scrollTo(boardScrollRef)`; scrollX shared value updated alongside, hit
  test re-run each frame.
- Divider: shared value `split` (upper fraction); upper pane height =
  split × workspaceHeight via `useAnimatedStyle` (no React renders while
  dragging); release projects velocity, snaps with a restrained spring,
  haptic + persisted only if the snap changed (`scheduleOnRN`).

## 4. Scheduling architecture

- API (unchanged): `GET /plan?start&end`, `POST /plan` (idempotent per
  date+target, appends), `PATCH /plan/:id {date}` (cross-day move, appends,
  no dedupe), `PATCH /plan/reorder {date,itemIds}`, `DELETE /plan/:id`.
- Collections and workouts are scheduled as a single reference assignment
  (never expanded) — same as web.
- `hooks/usePlan.ts`: optimistic create/move/reorder/remove with snapshot
  rollback, scoped to the signed-in owner's cached windows. Each window keeps
  only its date range. Server responses replace temporary IDs before refetch.
- Client guards in `usePlanScheduler`: skip + toast when the same target is
  already on the destination date. The scheduler serializes operations through
  refetch and checks fresh exact-date data even outside the visible horizon.
  Move and Undo re-check the source assignment by ID. The existing API makes
  create idempotent, while move's duplicate check remains a client preflight.
- Today does not read plan items (verified: only `apps/api/src/plan`
  touches `planItem`), so plan-list invalidation is sufficient. Scheduling onto
  the board for Today leaves Today's independent practice queue and log intact.

## 5. Implementation progress

- [x] Verified the spec and Git checkpoint against the existing web and mobile Plan.
- [x] Pure helpers and tests, workout read hooks, persisted split preference.
- [x] Hierarchical library, inspector, unified search and keyboard handling.
- [x] Kanban, range controls, selected destination and independently scrolling days.
- [x] Three divider snaps, UI-thread spring, accessibility adjustments and persistence.
- [x] Browser-to-board drag, board-to-board move, in-day reorder, overlay and edge auto-scroll.
- [x] Shared scheduling service, contextual actions, date chooser and Undo.
- [x] Core simulator workflows against an in-memory fixture API.
- [x] Record validation results and simulator artifacts.

## 6. File map

- `apps/mobile/app/(tabs)/plan.tsx` is the route and owns date range, destination and action wiring.
- `apps/mobile/components/plan/PlanBrowser.tsx` contains the internal browser stack, search, inspectors and scroll restoration.
- `PlanBoard.tsx` draws the date range and day columns. `PlanEntityRow.tsx` shares the press, long-press and grip regions.
- `PlanDrag.tsx` owns drag gestures and overlay. `PlanDivider.tsx` owns resize. `PlanDateSheet.tsx` is the month chooser, since the original mobile Plan had no distant-date picker.
- `apps/mobile/hooks/usePlanScheduler.ts` coordinates operations through the existing `usePlan.ts` mutations. `useWorkouts.ts` reads existing workout endpoints.
- `apps/mobile/lib/planWorkspace.ts` and its test file cover date labels, menu rules, hit tests and reorder math.
- `apps/mobile/stores/planWorkspaceStore.ts` persists the split on the device.

## 7. Testing and verification

- On the 402-point-wide MoveStack Dev iPhone simulator, fixture writes confirmed one exercise drop onto Today, one collection drop onto Tomorrow and one workout drop onto a date revealed by edge auto-scroll. The library sources remained in place.
- Cross-day drag and the contextual Move to Tomorrow action preserved assignment IDs. Same-day reorder sent the complete ordered ID set. Invalid drop produced no write.
- Resized to Browse, Schedule and Balanced and dropped onto the board at all three stops. The chosen split survived an app restart. Fixed the initial flex style overriding the animated height and used window coordinates to keep the handle tracking as its own position changes.
- Verified nested collection-to-exercise inspection, restoring a scrolled parent, and search results for all three entity types. The date chooser opened after menu dismissal, scheduled a workout in January and moved an existing card outside the visible horizon. Verified day-card removal and separate scheduling Undo.
- An injected 503 rolled back the optimistic card and showed an error. Rapid taps created one assignment. Undo removed it from the fixture. No production scheduling or practice writes were used for testing.
- API E2E passed all 11 tests against a disposable local PostgreSQL database with the existing migrations applied. The simulator fixture and database are independent of production.
- Repository check passed formatting, lint, typecheck, 489 tests (260 mobile,
  124 API, 105 web) and builds. The isolated PostgreSQL instance and test
  process used UTC, matching the Docker test workflow. Four pre-existing
  web lint warnings remain.
- Viewed light and dark layouts with fixture assignments. Simulator screenshots
  and a walkthrough are in `../plan-workspace-qa/`. The recording covers
  nested inspection, divider movement, an exercise drop, a cross-day move and
  the scheduled-card menu.
- Physical haptic feel, VoiceOver announcements, system Reduce Motion and a
  second smaller handset still need manual verification. The geometry tests
  cover a 320-point width. Populated columns scroll independently. Edge
  auto-scroll is horizontal.

## 8. Current checkpoint

Git baseline was `b7941f1`; commit `3fcfb2b` provided the basic single-day
Plan. Claude's helper tests, workout reads, split store and optimistic
workout preview were present locally and unwired. The route now composes
the full workspace on top of them. No API/schema change, commit, push or
device deployment was made. The working tree is ready for review or the next agent.

## 9. iPhone installation and bulk actions

The verified workspace release was signed and installed over MoveStack on
the paired iPhone 16 Pro. iOS denied the automatic launch while the phone was
locked. This installation predates the bulk actions below.

- Long press a populated date header to open **Copy day to…** or **Clear day**.
  Copy uses the existing calendar picker, appends in source order and skips
  deleted targets and duplicates. Clearing requires confirmation.
- **Settings → Plan → Clear future schedule** requires confirmation and clears
  Plan assignments from local tomorrow onward. Today’s Plan assignments,
  the Today practice queue and completed logs are preserved.
- The new authenticated routes are `POST /plan/clear` and `POST /plan/copy-day`.
  Both use the existing per-owner transaction lock. Clearing is a single
  filtered deletion. Copy inserts the eligible assignments together. The
  Plan and Settings screens now share a single mobile mutation queue.
- Verified copy, day clear and cancel, and future clear on the simulator with
  fixture data. The full repository check passed 492 tests and both builds.
  All 12 API end-to-end tests passed, including authentication and validation
  of the new routes. Database tests used the existing migrations on an
  isolated PostgreSQL instance.
- The bulk actions are in the working tree. The updated API must be deployed
  before distributing a mobile build with the new controls.

## 10. Week range toggle

Plan opens with one seven-day row. The **2 weeks** switch beside Today adds
a second row below the first, with matching weekdays aligned and one shared
horizontal scroll. Switching keeps the anchor and browser state, resets the
board scroll and retains an in-range destination. Drag hit testing resolves
both the week row and the day column.

Verified the aligned week rows and toolbar placement on the iPhone simulator.
Geometry tests cover the last day of both rows and the gap between them.

## 11. Board-only view

Drag the workspace divider to the top to collapse the browser without
unmounting it. In Board-only mode, the optional second week adds an adjustable
divider between the rows. The divider and drag hit testing share the row
proportions. Both dividers have accessibility actions. The workspace snap
persists, and the week proportions are kept for the current Plan session.
