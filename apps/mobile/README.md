# MoveStack mobile

Expo (React Native) app. It talks to the same Render API and Supabase project as the web app.

## Run on the iOS Simulator

```bash
nvm use
cp .env.example .env.local   # then fill in the two Supabase values
npx expo run:ios --device "MoveStack Dev"
```

Debug builds load JavaScript from Metro on your Mac, with live reload.

## Install on your own iPhone (free Apple ID, no TestFlight)

One time: Xcode > Settings > Accounts > add your Apple ID.

1. `open ios/MoveStack.xcworkspace` (the workspace, not the project).
2. Target MoveStack > Signing & Capabilities > Automatically manage signing, Team = your Personal Team.
3. Plug in the iPhone, unlock it, tap Trust. Turn on Settings > Privacy & Security > Developer Mode and restart when asked.
4. Choose the iPhone in Xcode's device menu. If signing still says "no devices", click Try Again.
5. Cmd + R. The first build takes 5 to 10 minutes.
6. On the phone: Settings > General > VPN & Device Management > your Apple ID > Trust.

Cmd + R builds the Release configuration (set by `plugins/withReleaseRun.js`), so the JavaScript is embedded and the app runs without your Mac. It uses the production API and Supabase values from `.env.local`.

Free accounts expire the app after 7 days: plug in and press Cmd + R again. If you run `expo prebuild --clean`, set `ios.appleTeamId` in `app.json` to keep your team.

To use Metro again, set the scheme's Run > Build Configuration back to Debug.
