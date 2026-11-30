# MoveStack beta releases (TestFlight)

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
3. `eas submit --platform ios --profile production --latest`: the first run
   offers to create the App Store Connect app record (name "MoveStack").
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
  - Beta description: "MoveStack is a daily mobility and functional-training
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
  "New to MoveStack? Sign up": email and password (6+ characters), then
  Supabase emails a confirmation link; the tester taps it, returns to the app
  and logs in. New accounts start empty; Foundations is optional (Settings >
  Starter Library).

## Supabase settings to fix before inviting testers (dashboard, owner only)

1. **Authentication > URL Configuration > Site URL** is still
   `http://localhost:3000`. Confirmation links confirm the account, then land
   on a dead page. Set it to the deployed web app, or any simple page that
   says "Email confirmed, return to MoveStack".
2. **Authentication > SMTP.** The built-in mailer allows only a few emails per
   hour for the whole project, so several friends signing up together will be
   throttled. Add a custom SMTP provider (Resend, Postmark and similar have
   free tiers).
3. **Forgot password is not implemented** on web or mobile. A reset email
   needs a page to land on (a web reset page or an app deep link plus an
   allowed redirect URL). Until then, reset a tester's password from the
   Supabase dashboard.
