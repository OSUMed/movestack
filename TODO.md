# TODO

## Make accounts invite-only

Right now anyone can create a MoveStack account. The goal is that only people I add myself can log in.

Hiding the signup page is not enough. The Supabase key is public (it ships inside the web app), so someone could still call Supabase's signup directly. The real switch is in Supabase.

1. Supabase dashboard: Authentication > Sign In / Providers > turn off "Allow new users to sign up".
2. Remove the web signup page (`apps/web/src/app/signup`) and the "Sign up" link on the login page, since it will only show an error after step 1.
3. To add a person: Supabase dashboard > Authentication > Users > Add user. Set their email and password and tick "auto confirm".

The mobile app already has no signup screen, so it needs no change.

If the app ever goes on the public App Store (not just TestFlight): Apple will need a demo account to log in with during review. Create one for them with step 3.

## Mobile follow-ups

Left out of the first mobile versions on purpose. Each is on the web app already.

- Today: suggested exercises, drag to reorder, the "Completed today" section, and the confetti at 100%.
- Today and Exercises: the Focus basket buttons (they come with the Focus tab).
- Exercises: collection filters, select mode, creating and editing exercises, practice stats on each row.
- Exercise detail: embedded Vimeo and YouTube players (mobile opens them in the in-app browser).
- Settings: the API environment choice is not saved between launches.
