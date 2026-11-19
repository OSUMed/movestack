'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import {
  useOnboardingStatus,
  useSetOnboardingVisibility,
} from '@/hooks/useOnboarding';
import { supabase } from '@/services/supabaseClient';
import { useAuthStore } from '@/stores/authStore';

export default function SettingsPage() {
  const session = useAuthStore((s) => s.session);
  const setOnboardingDismissed = useAuthStore((s) => s.setOnboardingDismissed);
  const { data: onboarding } = useOnboardingStatus();
  const setVisibility = useSetOnboardingVisibility();

  function toggleOnboarding() {
    const next = !onboarding?.onboardingVisible;
    // Resets the per-session "already clicked through" flag too, so
    // turning it back on makes it reappear right away rather than waiting
    // for the next sign-in.
    if (next) setOnboardingDismissed(false);
    setVisibility.mutate(next);
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4">
      <h1 className="font-heading text-2xl font-semibold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{session?.user.email}</p>
          <Button
            variant="outline"
            onClick={() => void supabase.auth.signOut()}
          >
            Log out
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Theme</p>
          <ThemeToggle />
        </CardContent>
      </Card>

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
    </div>
  );
}
