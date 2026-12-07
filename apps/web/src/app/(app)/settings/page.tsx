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
import {
  useOnboardingStatus,
  useSetOnboardingVisibility,
} from '@/hooks/useOnboarding';
import { supabase } from '@/services/supabaseClient';
import { useAuthStore } from '@/stores/authStore';
import { useTourStore } from '@/stores/tourStore';

export default function SettingsPage() {
  const session = useAuthStore((s) => s.session);
  const setOnboardingDismissed = useAuthStore((s) => s.setOnboardingDismissed);
  const { data: onboarding } = useOnboardingStatus();
  const setVisibility = useSetOnboardingVisibility();
  const tourEnabled = useTourStore((s) => s.enabled);
  const setTourEnabled = useTourStore((s) => s.setEnabled);
  const startTour = useTourStore((s) => s.start);

  function toggleOnboarding() {
    const next = !onboarding?.onboardingVisible;
    // Resets the per-session "already clicked through" flag too, so
    // turning it back on makes it reappear right away rather than waiting
    // for the next sign-in.
    if (next) setOnboardingDismissed(false);
    setVisibility.mutate(next);
  }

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
          <CardTitle className="text-base">Onboarding</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">
              Show the welcome / Starter Library screen on sign-in
            </p>
            <p className="text-xs text-muted-foreground">
              Turning this on brings it back even if you already finished
              onboarding.
            </p>
          </div>
          <Button
            variant={onboarding?.onboardingVisible ? 'secondary' : 'outline'}
            disabled={!onboarding || setVisibility.isPending}
            onClick={toggleOnboarding}
          >
            {onboarding?.onboardingVisible ? 'On' : 'Off'}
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
