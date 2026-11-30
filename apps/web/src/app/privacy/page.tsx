import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | MoveKeep',
  description:
    'What MoveKeep collects, how it uses your data, and how to request deletion.',
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-7 px-6 py-12 leading-relaxed sm:py-16">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl font-semibold">
          MoveKeep Privacy Policy
        </h1>
        <p className="text-sm text-muted-foreground">
          Updated <time dateTime="2026-11-30">November 30, 2026</time>
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="font-heading text-xl font-semibold">
          What we collect and why
        </h2>
        <p>
          We use your email address, account ID, and profile name to manage your
          account. Supabase Auth handles your password and sends confirmation
          emails. We store the exercises, notes, media links, collections,
          workouts, practice history, and schedules you save. We use these
          records and settings such as your time zone and day reset time to show
          your practice, suggestions, and progress across devices.
        </p>
        <p>
          Your device or browser stores your sign-in session and preferences
          such as your theme and Focus basket.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-heading text-xl font-semibold">Services we use</h2>
        <p>
          Supabase manages sign-in and stores account and practice data. Render
          hosts the API, Vercel hosts the website, and Expo delivers mobile app
          updates. When you use the app or website, these providers may process
          technical information such as your IP address and request details to
          provide and maintain their services.
        </p>
        <p>
          Exercise videos and thumbnails may load from services such as YouTube
          or Vimeo. Those services receive requests from your device and apply
          their own privacy policies. If you connect an AI client such as
          Claude, that service receives the MoveKeep data it accesses through
          the connection.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-heading text-xl font-semibold">
          Retention and deletion
        </h2>
        <p>
          We keep your saved records until you delete them or your account is
          deleted. You can remove individual records in the app. Signing out
          ends your session and keeps your saved records.
        </p>
        <p>
          Account deletion removes your account and its associated records from
          the active database. Backups and hosting logs may retain copies
          according to the relevant provider’s retention settings.
        </p>
        <p>
          For privacy questions or to request account deletion during the beta,
          use the support channel provided with your MoveKeep invitation.
          Include the email address you use to sign in.
        </p>
      </section>
    </main>
  );
}
