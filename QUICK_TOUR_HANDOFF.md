# MoveStack Quick Tour — Implementation Handoff

This is a short video, under 60 seconds, of the real MoveStack mobile app:

1. It is recorded on the iOS simulator with an isolated demo account.
2. It is composed with Remotion: touch indicators, short captions, subtle zooms, transitions.
3. It is hosted in Supabase Storage.
4. It plays in the app from Settings using the system video player.

Any agent can resume from this file and the repository. Nothing here depends on chat history.

## 1. Decisions (owner, 2026-11-29)

- **Five chapters from the mobile app** (the web tour is not used), about 10 seconds each:
  1. **Start your day:** the Start day swipe and "Up next".
  2. **Practice:** tick exercises; they fold into "Completed"; open a "Suggested for you" drawer.
  3. **Focus:** a Focus Basket session with the timer, then log the practice.
  4. **Plan:** drag Calf raises from Suggested Exercises onto the board, then move the scheduled card to a second day.
  5. **Progress:** the End day swipe, the Weekly Journey ("N of M weekly targets"), then Analytics → Foundations.
- **Demo data:** a separate demo account in the existing Supabase project, seeded only through the normal API. The owner's account is never touched, and no personal data may appear on screen.
- **Hosting:** a public `tutorials` bucket in the existing Supabase Storage. Uploads are limited to the demo account by an RLS policy, so no admin key is needed. There is no new hosting service.
- **Playback:** Settings → Quick tour uses the existing web view and the iOS video player.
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
- **Simulator UDID:** `QUICK_TOUR_UDID`, defaulting to the dedicated "MoveStack Quick Tour", `CFF9AD1C-CDDB-4BD6-BED2-F07146D8EB63`.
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
    -destination "id=CFF9AD1C-CDDB-4BD6-BED2-F07146D8EB63" -derivedDataPath /tmp/movestack-sim build
  xcrun simctl install CFF9AD1C-CDDB-4BD6-BED2-F07146D8EB63 \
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

## 4. Status: V1 shipped (2026-11-29)

**V1 backup (public, shareable):** https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movestack-quick-tour-v1.mp4 (51 s, 1080x1920, H.264, 2.8 MB). The backup was downloaded from the original stable URL and verified byte for byte after upload.

| Step                              | Status                                                                                                                                                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Demo account, bucket and policies | **done**: email confirmed, bucket SQL run                                                                                                                                                                                     |
| Recording simulator               | **done**: "MoveStack Quick Tour" (`CFF9AD1C-CDDB-4BD6-BED2-F07146D8EB63`), signed in as the demo account (`npm run tour:login`), Light mode, Autumn Café, Autumn leaves. The owner's "MoveStack Dev" simulator is never used. |
| Seed, record, render, upload      | **done**: `tour:seed` -> `tour:record` -> `tour:render` -> `tour:upload`                                                                                                                                                      |
| Visual review                     | **done**: contact sheet and close-ups; meets the V1 bar (all five features shown, readable with zooms, under 60 s)                                                                                                            |
| App                               | **done**: a Quick tour card at the top of Settings opens `app/quick-tour.tsx`, which plays the hosted MP4                                                                                                                     |

The app picks up the stable video without a release. The CDN may cache it for up to five minutes. See the V2 notes below before replacing it.

## 5. Known limitations

- **No onboarding entry**: the app has no onboarding flow yet. When one exists, it can route to `/quick-tour`.
- **Tap timing is approximate.** `TIMING.touchLatency` (0.1 s) was measured from the first recordings; some indicators can be off by a frame or two.
- **Static endings**: the simulator writes no frames while the screen is still, so some recordings end a little before their `end` mark. The composition holds the last frame.
- **Recorded build**: the footage comes from the build installed on the recording simulator. Rebuild and reinstall it from `dev` before re-recording when the UI changes.
- **Privacy**: only check Settings > Account before recording starts. It shows the demo email.
- **Date-dependent**: the Plan chapter uses today's and tomorrow's columns. The Weekly Journey reflects the week when the tour is recorded.

## 6. The composition (`tools/quick-tour/src/`)

| File            | What it does                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `chapters.ts`   | The five chapters (recording name, title, caption), the timing budget (`TIMING`) and the event types the recorder logs     |
| `Root.tsx`      | Registers `QuickTour` (1080x1920, 30 fps); `calculateMetadata` reads `public/recordings/<name>.json` and fits each chapter |
| `QuickTour.tsx` | Opening card, five chapters and closing card in a `TransitionSeries` with 12-frame fades                                   |
| `Chapter.tsx`   | Header (number, Lora title, Inter caption) and the recording in a phone frame, with touch indicators and zoom              |
| `Overlay.tsx`   | Tap, swipe and highlight indicators drawn from the touch log                                                               |
| `TitleCard.tsx` | "MoveStack / A quick tour" and "MoveStack / Watch again in Settings"                                                       |
| `theme.ts`      | Autumn Café colors; loads Lora and Inter from `public/fonts/` (copied from `apps/mobile/assets/fonts`)                     |

**Timing:** each chapter is at most 11 s on screen. A longer recording is sped up by at most 1.5x; beyond that its end is trimmed. With five full chapters the tour is about 50 s. An unrecorded chapter shows a 4 s placeholder, so Studio always opens.

**What `record.mjs` must log** (helpers in `scripts/sim.mjs`). Times are seconds into the recording; positions are simulator points (402 x 874):

- `tap(...)` and `swipe(...)` log themselves and become touch indicators.
- `mark("begin")` and `mark("end")` set where the chapter starts and stops. Without them the whole recording is used.
- `mark("zoom", { x, y, scale: 1.12, d: 2 })` eases toward a point and back. The composition caps zoom at 1.15×.
- `mark("highlight", { x, y, width, height, d: 1.5 })` draws a soft outline around a frame (top-left plus size, as `describe()` returns in `frame`).

If indicators land early or late against the footage, tune `TIMING.touchLatency` (0.1 s now).

## 7. V2 regeneration

- Today starts with Wall slides, Dead bugs and Thoracic rotations. Calf raises
  appear in the suggestions and are dragged onto Plan, then moved to a second
  date. The recorder checks the saved assignment after each drop.
- Wall slides have an exercise target of one and belong to the demo's Shoulder
  mobility collection, also with a target of one. The script verifies both
  goals advance after the check-off. Foundation defaults outside the demo
  account stay in the API.
- The recorder verifies the demo identity outside the captures. The app's
  stable video URL still points into the same public `tutorials` bucket.
- Versioned uploads use a second argument, for example
  `npm run tour:upload -- out/quick-tour.mp4 movestack-quick-tour-v2.mp4`.
  Upload the verified file to the stable URL with `npm run tour:upload`.

- `node scripts/edit-take.mjs scripts/v2-edit.json` trims simulator wait time and
  remaps the original touch log. The checked-in timing manifest describes the
  shipped V2 recording. For a fresh recording, use a separate take directory
  or move the old `out/raw/` aside, and make a new timing manifest from the raw
  footage. The script keeps an untouched copy of the input clips in `out/raw/`.

**V2 release (2026-11-29):** 52.2 seconds, 1080 × 1920, H.264, 1.9 MB.
The rendered Plan chapter shows Calf raises dropped onto Monday, then the
same card moved to Sunday. Both assignments were verified through the API.
The public V2 download was byte-compared with the render and returned HTTP 206
for a ranged request. Settings → Quick tour played V2 on the iPhone simulator
using the stable URL.

- [V2 release](https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movestack-quick-tour-v2.mp4)
- [Stable in-app video](https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movestack-quick-tour.mp4)

## 8. Getting Started video and music (2026-11-30)

A second tutorial, complementary to the Quick Tour: the Quick Tour shows what the app can do, Getting Started shows how to use it consistently. Both play from Settings > Learn MoveKeep.

**Hosted:** https://wujaixtozyjfthofmrbu.supabase.co/storage/v1/object/public/tutorials/movekeep-getting-started.mp4 (68.7 s, 1080x1920, 5.8 MB). The Quick Tour object was re-rendered with the same V2 footage and timing plus music (52.2 s, 3.9 MB); the previous file is not kept in Storage.

**Chapters** (one example collection throughout, every number a genuine result of the demo seed and the on-camera actions):

1. Set your foundation: Collections, Foundations filter, then Edit and Shoulder mobility's weekly target 0 to 2.
2. Collection goals: Shoulder mobility shows 0 of 2; Shoulder rotations, Just did it; the collection shows 1 of 2.
3. Build consistency: Start day, two check-offs, Past practice logs Calf raises on the previous Sunday, End day and the Weekly Journey.
4. Personal goals: Edit, Single-leg balance weekly target 0 to 2 and priority +1, Save; Just did it shows 1 of 2 planned practices, and its collection (Balance & Single-leg Control) shows 1 of 1.
5. Grow your library: Add exercise "Band pull-apart(s)" into Shoulder mobility with no weekly target.

**Commands** (from `tools/quick-tour/`, Node 24, recording simulator signed in as the demo account with Light mode, Autumn Café and Autumn leaves):

```bash
npm run gs:seed      # resets the demo account to the Getting Started state (run by gs:record too)
npm run gs:record    # records the five chapters, then cuts automation idle time (gs-edit.mjs)
ONLY=gs-5-library node scripts/record-gs.mjs && node scripts/gs-edit.mjs   # re-record one chapter
npm run gs:render    # out/getting-started.mp4
npm run gs:upload    # replaces the hosted Getting Started object
```

**Files:** `scripts/seed-gs.mjs`, `scripts/record-gs.mjs`, `scripts/gs-edit.mjs` (builds the edit manifest from each touch log: every interaction keeps a short lead-in and enough time after it for the app to respond; only idle time spent reading the screen is cut; originals are kept in `out/raw/`), and in `src/`: `GS_CHAPTERS` in `chapters.ts`, a second composition `GettingStarted` in `Root.tsx`, mid-chapter captions (`caption` events) in `Chapter.tsx`.

**Music:** `scripts/make-music.py` synthesizes the track from scratch (soft electric piano and pad, 72 BPM, Fmaj9 - Am7 - Dm9 - Bbmaj7, gentle reverb), so it is owned outright with no license to track. Regenerate with `uv run --with numpy python scripts/make-music.py`, then `afconvert -f m4af -d aac -b 96000 out/quiet-joy.wav public/music/quiet-joy.m4a`. Both compositions play it at 0.55 with fades.

**App:** Settings > Learn MoveKeep has two cards (Quick tour, Getting started) that open `/quick-tour?video=...`. The player's speaker button toggles sound; it starts muted and the choice is remembered on the device for both videos (`stores/tutorialStore.ts`).

**Known limitations:**

- **Seed renames make Foundations re-add copies.** Each Foundations install adds a fresh copy of an exercise the seed renamed. `seed-gs.mjs` deletes the unkeyed same-named copies each run (demo account only); `seed.mjs` (Quick Tour) does not, so run `gs:seed` after it before recording Getting Started.
- **Weeks start on Monday.** Recorded on a Monday, past practice for "yesterday" lands in the previous week, so it does not raise this week's numbers; the caption says only "Forgot to log one? Add it later."
- **idb can drop a final keystroke**, hence "Band pull-apart" in the current take; the seed and recorder accept both spellings.
- **Length is 68.7 s**, over the 60 s goal; chapters 3 and 4 play up to 1.5x speed to keep it there.
