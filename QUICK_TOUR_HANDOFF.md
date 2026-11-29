# MoveStack Quick Tour — Implementation Handoff

This is a short video, under 60 seconds, of the real MoveStack mobile app:

1. It is recorded on the iOS simulator with an isolated demo account.
2. It is composed with Remotion: touch indicators, short captions, subtle zooms, transitions.
3. It is hosted in Supabase Storage.
4. It plays natively in the app from Settings and the optional onboarding.

Any agent can resume from this file and the repository. Nothing here depends on chat history.

## 1. Decisions (owner, 2026-11-29)

- **Five chapters from the mobile app** (the web tour is not used), about 10 seconds each:
  1. **Start your day:** the Start day swipe and "Up next".
  2. **Practice:** tick exercises; they fold into "Completed"; open a "Suggested for you" drawer.
  3. **Focus:** a Focus Basket session with the timer, then log the practice.
  4. **Plan:** schedule from the library (Spotlight or Foundations) onto the board.
  5. **Progress:** the End day swipe, the Weekly Journey ("N of M weekly targets"), then Analytics → Foundations.
- **Demo data:** a separate demo account in the existing Supabase project, seeded only through the normal API. The owner's account is never touched, and no personal data may appear on screen.
- **Hosting:** a public `tutorials` bucket in the existing Supabase Storage. Uploads are limited to the demo account by an RLS policy, so no admin key is needed. There is no new hosting service.
- **Playback:** native `expo-video`, from a Quick Tour entry in Settings and the optional onboarding.
- **Look:**
  - **Theme:** the Autumn Café theme with the Autumn leaves celebration, set on the simulator before recording.
  - **Tone:** Quiet Joy, with no narration, no marketing effects and no clutter.
  - **Honesty:** only real interactions, and no interface redesigned for the video.
- **Tooling stays out of the app runtime.** Everything lives in `tools/quick-tour/`, which is outside the npm workspaces (`apps/*`).

## 2. Asset locations

| What                                     | Where                                                                        | In git?                                |
| ---------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------- |
| Recording, seeding and upload scripts    | `tools/quick-tour/scripts/`                                                  | yes                                    |
| Remotion compositions                    | `tools/quick-tour/src/`                                                      | yes                                    |
| Remotion config                          | `tools/quick-tour/remotion.config.ts`                                        | yes                                    |
| Bucket and policy SQL                    | `tools/quick-tour/supabase/tutorials-bucket.sql`                             | yes                                    |
| Demo account credentials                 | `tools/quick-tour/.env.local` (mode 600)                                     | **no** (gitignored)                    |
| Raw simulator recordings plus touch logs | `tools/quick-tour/public/recordings/<chapter>.mp4` and `.json`               | **no** (regenerate with `tour:record`) |
| Rendered video                           | `tools/quick-tour/out/quick-tour.mp4`                                        | **no**                                 |
| Hosted video                             | `<SUPABASE_URL>/storage/v1/object/public/tutorials/movestack-quick-tour.mp4` | n/a                                    |

**Where the scripts get their configuration:**

- **Supabase URL and publishable key:** read from `apps/mobile/.env.local`, never printed.
- **API:** `QUICK_TOUR_API_URL`, defaulting to production `https://movestack-api.onrender.com`.
- **Simulator UDID:** `QUICK_TOUR_UDID`, defaulting to "MoveStack Dev", `E662D18A-2498-4A9B-9CE4-63A420058910`.
- **idb:** `IDB`, defaulting to `/Users/srim/.pyenv/versions/3.11.0/bin/idb`.

**The demo account** is `srikanthsmedicherla+movestackdemo@gmail.com`, a plus-alias of the owner's Gmail.

## 3. Commands

Run these from `tools/quick-tour/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`).

```bash
npm install                      # once
npm run tour:account -- <email>  # once: creates the demo account; the owner confirms the email
npm run tour:seed                # resets the demo account to its starting state (run before every recording)
npm run tour:record              # drives the simulator and records the five chapters
npm run studio                   # Remotion Studio preview
npm run tour:render              # -> out/quick-tour.mp4 (H.264, CRF 26, free license)
npm run tour:upload              # replaces the hosted video; prints the shareable URL
```

**Simulator preparation, which `tour:record` checks and does where it can:**

- The MoveStack Release build of the current `dev` is installed on the simulator. `apps/mobile/ios/` is generated and gitignored; create it with `npx expo prebuild` if it's missing. To build and install:
  ```bash
  cd apps/mobile/ios
  xcodebuild -workspace MoveStack.xcworkspace -scheme MoveStack -configuration Release \
    -destination "id=E662D18A-2498-4A9B-9CE4-63A420058910" -derivedDataPath /tmp/movestack-sim build
  xcrun simctl install E662D18A-2498-4A9B-9CE4-63A420058910 \
    /tmp/movestack-sim/Build/Products/Release-iphonesimulator/MoveStack.app
  ```
- The app is signed in as the demo account, never the owner's.
- The theme is Autumn Café and the celebration style is Autumn leaves.
- The status bar is overridden (9:41, full battery) by `cleanStatusBar()` in `scripts/sim.mjs`.

**How recording works** (`scripts/sim.mjs`):

- `idb ui describe-all` finds real controls by their accessibility labels.
- `idb ui tap/swipe/text` interacts.
- `xcrun simctl io <udid> recordVideo` captures the screen.
- Every touch is logged with its time in the recording, to `<chapter>.json`.

## 4. Status

| Step                                                                                       | Status                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Inspect infrastructure                                                                     | **done**: Storage was unused, there is no admin key in code, web sign-up requires email confirmation, the app had only a WebView (YouTube) player, and workspaces are `apps/*` |
| Install Remotion Agent Skills                                                              | **done**: the `remotion@remotion` plugin, user scope                                                                                                                           |
| Scaffold `tools/quick-tour` (Remotion 4.0.547, `@remotion/media`, `@remotion/transitions`) | **done**                                                                                                                                                                       |
| Demo account                                                                               | **created, waiting for the owner to confirm the email**                                                                                                                        |
| Seed script (`scripts/seed.mjs`)                                                           | written; first run waits for the confirmation                                                                                                                                  |
| Simulator helpers (`scripts/sim.mjs`)                                                      | written                                                                                                                                                                        |
| Chapter recording script (`scripts/record.mjs`)                                            | **todo**: explore each screen as the demo account, then script the five chapters                                                                                               |
| Remotion composition `QuickTour`                                                           | **todo**                                                                                                                                                                       |
| Render and visual review                                                                   | **todo**                                                                                                                                                                       |
| Storage bucket and policy                                                                  | **SQL written, the owner runs it**: `tools/quick-tour/supabase/tutorials-bucket.sql`                                                                                           |
| Upload script (`scripts/upload.mjs`)                                                       | written; needs the bucket                                                                                                                                                      |
| App: `expo-video`, Quick Tour screen, Settings entry, onboarding entry                     | **todo**: needs a native rebuild, and this worktree must get its own `node_modules` (it currently links into `movestack-mobile-wt`)                                            |

## 5. Remaining tasks, in order

1. The owner confirms the demo email and runs the bucket SQL.
2. `npm run tour:seed`, and check the output ("Foundations covered 3 of 14").
3. Sign the simulator into the demo account, then set Autumn Café and Autumn leaves.
4. Write `scripts/record.mjs`: one function per chapter, using the `sim.mjs` helpers, recording each chapter to its own file.
5. Build the `QuickTour` composition in `src/`. Use a `TransitionSeries` of five chapter scenes; each is the recording in a quiet device frame, plus touch indicators from the JSON, one short caption and an optional gentle zoom. Use Autumn Café colors, and keep the total under 60 seconds.
6. Render, then review stills and the full video visually. Fix and re-render as needed.
7. Upload, and record the shareable URL here.
8. App: add `expo-video`, a Quick Tour screen that plays the hosted URL, a Settings entry, and an onboarding entry. Rebuild and verify on the simulator and the phone.
