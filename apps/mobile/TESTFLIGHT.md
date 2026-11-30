# MoveKeep beta releases (TestFlight)

Cloud builds run on Expo EAS, so no Mac storage is used. Bundle id
`com.movestack.mobile.fafi4`, EAS project `@srikanthm/movestack`. Release from
a clean checkout of `dev` (the branch that has Plan, Foundations and the
Quick Tour). Run everything below from `apps/mobile` with Node 20.

## Ship a new build (native change, or any change you want as a fresh binary)

```
npm run release:ios
```

This builds on EAS, bumps the build number automatically (remote counter), and
submits to TestFlight. Apple processes it for about 10-30 minutes; testers get
it from the TestFlight app.

## Ship a JS or UI change over the air (no rebuild, no review)

```
npm run release:ota -- "what changed"
```

Works for JavaScript, styles and assets. It reaches installed builds with the
same app `version` (runtime policy `appVersion`). Changing a native package,
a config plugin or `version` in `app.json` needs `release:ios` instead; bump
`version` whenever you do, so old binaries never receive JS they can't run.
Installed apps check for updates on launch; the new code applies on the next
launch after the download.

## One-time setup (done once, interactive)

1. `eas login` (account `srikanthm`).
2. `eas build --platform ios --profile production`: sign in with the Apple ID
   that owns the paid Apple Developer Program membership, answer the 2FA
   prompt, and accept creating the distribution certificate and provisioning
   profile. EAS stores them; nothing is committed.
3. The App Store Connect record ("MoveKeep: Exercise Library", SKU
   `movestack-ios`, Apple ID 6841197618) already exists, and `ascAppId` is set
   in `eas.json`, so `eas submit --platform ios --profile production --latest`
   (or `npm run release:ios`) needs no further setup.
4. In App Store Connect > TestFlight, add testers (see below).

Environment variables (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL`,
`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) live in EAS (`eas env:list production`),
not in git. Production builds always use the Render API; the Local API switch
in Settings exists only in development builds.

## What is not in the build

`.easignore` keeps tutorial tooling (`tools/`), recordings, docs, generated
native folders and env files out of the cloud upload. The Quick Tour video is
streamed from the public `tutorials` Supabase bucket, so replacing that file
updates the tour for everyone with no release.

## Beta testers

- **Internal testing** (up to 100 people on your App Store Connect team, no
  Apple review): add them under Users and Access, then TestFlight > Internal.
- **External testing** (friends by email or public link, up to 10,000): needs
  a one-time Beta App Review of the first build, usually about a day.
  Under TestFlight > Test Information, give:
  - Beta description: "MoveKeep is a daily mobility and functional-training
    practice tracker. Start your day, check off exercises, run a Focus
    session, plan your week and see your progress."
  - What to test: sign in, take the Quick Tour (Settings), start the day,
    complete an exercise, try Focus and Plan, end the day. Report anything
    confusing or broken.
  - Feedback: reply to the invite email, or use TestFlight's screenshot
    feedback (shake the phone or take a screenshot in the app).
  - Review sign-in: a demo account for Apple's reviewer. Create a dedicated
    one; do not use a personal account. Enter its credentials only in App
    Store Connect, never in the repo.
- **Accounts:** each tester has their own account and sees only their own
  data (verified against production with two accounts). The login screen has
  "New to MoveKeep? Sign up": email and password (6+ characters), then
  Supabase emails a confirmation link; the tester taps it, returns to the app
  and logs in. New accounts start empty; Foundations is optional (Settings >
  Starter Library).

## Sign-up and email: setup and V1 limitations

**Required before inviting testers (dashboard, owner only):** Supabase >
Authentication > URL Configuration > **Site URL** =
`https://movestack-five.vercel.app` (it defaults to `http://localhost:3000`,
which gives testers a dead page after they tap the confirmation link). The
link still confirms the account; the tester then returns to the app and logs
in.

**Accepted limitations for the V1 private beta (deferred to V2):**

- **Email delivery is Supabase's built-in mailer.** It is limited to a few
  emails per hour for the whole project, and mail can land in spam. Invite
  friends in small groups (a few per hour), and ask anyone who doesn't see
  the email to check spam. If someone is stuck, confirm their user by hand in
  the Supabase dashboard (Authentication > Users). V2: add a custom SMTP
  provider (Resend, Postmark).
- **No forgot-password.** A reset email needs a page to land on (a web reset
  page, or an app deep link plus an allowed redirect URL). Until V2, reset a
  tester's password from the Supabase dashboard.
- **Confirmation opens in the browser, not the app.** There is no deep link
  back into MoveKeep; the screen says to come back and log in.

## Before the first release (checklist)

Nothing has been built, submitted or published yet. When you approve a release:

1. **Latest code.** Merge `release/testflight-beta` into `dev` (it touches
   only `.easignore`, `TESTFLIGHT.md`, `app.json`, `eas.json`, `package.json`,
   `package-lock.json` and one block of `SettingsScreen.tsx`), then build from
   a clean, up-to-date `dev`: `git fetch && git status` must show nothing to
   pull and nothing uncommitted. The build uploads your local checkout.
2. **Checks pass:** from `apps/mobile`, `npx tsc --noEmit`, `npx vitest run`,
   `npx eslint .`.
3. **Backend compatibility.** The app ships with the API it was built against.
   Confirm production Render runs the `deploy` branch commit that matches the
   features in the app (new endpoints and migrations deployed first, never
   after), `GET /health` returns 200 and an unauthenticated data call
   returns 401.
4. **EAS Update.** `eas channel:view production` is Active, `app.json` has
   `updates.url` and `runtimeVersion.policy: appVersion`, and `expo-updates`
   is in `package.json`. After the first build is installed, confirm with a
   trivial `release:ota` that it arrives.
5. **Secrets.** `eas env:list production` shows the three `EXPO_PUBLIC_*`
   variables; nothing sensitive is in git (`git grep -i service_role`).
6. Then follow "One-time setup" above.
