'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import {
  DaySettings,
  LearnSettings,
  LibrarySettings,
  PlanSettings,
} from '@/components/settings/MoveKeepSettings';
import { MobileNavigationSettings } from '@/components/settings/MobileNavigationSettings';
import { ThemeGallery } from '@/components/settings/ThemeGallery';
import { supabase } from '@/services/supabaseClient';
import { useAuthStore } from '@/stores/authStore';
import { useTourStore } from '@/stores/tourStore';

export default function SettingsPage() {
  const session = useAuthStore((s) => s.session);
  const tourEnabled = useTourStore((s) => s.enabled);
  const setTourEnabled = useTourStore((s) => s.setEnabled);
  const startTour = useTourStore((s) => s.start);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">Settings</h1>

      <LearnSettings />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Light / dark mode</p>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Theme</CardTitle>
          <p className="text-sm text-muted-foreground">
            Pick a palette and illustrated sidebar - changes apply instantly and
            persist across sessions.
          </p>
        </CardHeader>
        <CardContent>
          <ThemeGallery />
        </CardContent>
      </Card>

      <MobileNavigationSettings />

      <DaySettings />

      <LibrarySettings />

      <PlanSettings />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Welcome screen</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            Revisit the welcome and Starter Library screen.
          </p>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href="/onboarding" />}
          >
            Open
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Product Tour</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-muted-foreground">
                Offer the interactive walkthrough
              </p>
              <p className="text-xs text-muted-foreground">
                Controls whether &ldquo;Take a Tour&rdquo; is offered from the
                Starter Guide. Turning this off doesn&apos;t stop a tour already
                running.
              </p>
            </div>
            <Button
              variant={tourEnabled ? 'secondary' : 'outline'}
              onClick={() => setTourEnabled(!tourEnabled)}
            >
              {tourEnabled ? 'On' : 'Off'}
            </Button>
          </div>
          <Button variant="outline" onClick={() => startTour()}>
            Take a Tour now
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <p className="text-sm text-muted-foreground">
              {session?.user.email}
            </p>
            <Link
              href="/privacy"
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Privacy Policy
            </Link>
          </div>
          <Button
            variant="outline"
            onClick={() => void supabase.auth.signOut()}
          >
            Log out
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
