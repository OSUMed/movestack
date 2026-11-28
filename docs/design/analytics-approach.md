# Analytics on mobile: approach (draft for review)

**Status:** proposed, not built. Edit this file directly; the build follows it.

## 1. What exists today

### The data (API, `GET /practice/analytics`)

Computed entirely on the server (`apps/api/src/practice/practice.service.ts#analytics`). The app never downloads raw log history.

- **Window:** a rolling 7, 14 or 28 days ending today (local timezone), compared with the equal window just before it.
- **Practice count (`current`, `previous`):** distinct days with at least one log in the window. Two logs on one day count once.
- **Expected (`expected`):** from the exercise's frequency, scaled to the window. For 14 days that is daily 14, every other day 7, three a week 6, two a week 4, weekly 2, as needed 0 (`scheduling.util.ts`).
- **Pace:** `good` if current is at least expected, `behind` otherwise, `no_target` for as-needed exercises.
- **Goal fulfillment:** `min(current / expected, 1) × 100`, capped so one exercise can't make up for another. It is empty for as-needed exercises.
- **Collection score:** the average goal fulfillment of the collection's exercises, ignoring those with no target. It is compared with the previous window as a point change (`deltaPp`).
- **New exercises:** exercises created during the previous window are flagged `insufficientHistory`, so no misleading comparison is shown.
- **Sleeping exercises:** left out unless asked for.

### The web page (`apps/web/src/app/(app)/analytics/page.tsx`)

- **Controls:** a period selector (7, 14, 28 days) and "Include sleeping exercises".
- **Collection cards:** three, for collections named exactly "Foundations", "Hip Mobility" and "Core & Stability" (hard-coded). Each shows the score and the change against the prior period.
- **Exercise table:** search, collection filter, a pace filter (all, good, behind), and sorts by shortfall (default), name, current, change, pace, frequency and priority.

## 2. Proposed mobile approach

The direction comes from the design system (Quiet Joy 04, "Progress"): a page heading, then 24dp, then metrics grouped in 32dp sections. Charts use the semantic accent with text labels, and there are no unnecessary cards. It reuses the server calculation unchanged and shares any client logic with the web, as the exercise screens now do.

1. **Header:** "Analytics" (Lora page heading) with a 7 / 14 / 28 days segmented control.
2. **Collections section:** one flat row per collection: name, an 8dp progress bar (the design system's progress bar) for the score, and "+6 pp vs previous 14 days" as text. The default is all collections, sorted by name (see decision 4).
3. **Exercises section:** flat rows like the Library: name, "4 of 6 days · Behind", and the change against the previous window. There's a pace filter and sort in compact menus, and "Include sleeping" sits inside the filter menu. Tap a row to open the exercise detail.
4. **Empty and early states:** "Not enough history yet" for new exercises. No-target exercises are listed quietly, never as failing.
5. **Shared logic:** move the web table's filter and sort rules into `apps/web/src/lib`, as was done for the Library, so both apps sort and filter identically.

No new endpoints, dependencies or AI features.

## 3. Known differences to decide on

These come from the current models. They don't need fixing to build Analytics, but they're visible to someone who compares screens.

|        | Weekly Journey (Today, end of day) | Analytics                                   |
| ------ | ---------------------------------- | ------------------------------------------- |
| Unit   | Logged completions                 | Distinct practice days                      |
| Target | `targetPerWeek` (0–7)              | From `frequency` (daily, three a week, ...) |
| Period | Monday to today                    | Rolling 7, 14 or 28 days                    |
| Cap    | Per exercise, at its weekly target | Per exercise, at 100%                       |

So an exercise set to "daily" with a weekly target of 3 can be complete on the journey but behind in Analytics. Exercise Detail currently shows both: "This week: x of target" and the 14-day line.

## 4. Decisions for you

1. **Unit:** should the journey count days instead of logs, so it matches Analytics, or should Analytics label its unit plainly ("days practiced")?
2. **Target source:** should `targetPerWeek` and `frequency` stay independent, or should one be derived from the other?
3. **Default period:** 14 days, as on the web?
4. **Collection cards:** keep the web's three hard-coded collections, show all, or let you pin favourites?
5. **Sort default:** shortfall (most behind first), or priority?
6. **Charts:** start with bars and text only, or add a small trend line per collection over several periods? That would need a new endpoint.
