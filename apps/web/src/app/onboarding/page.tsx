'use client';

import { CheckCircle2, Dumbbell, Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { OnboardingIllustration } from '@/components/onboarding/OnboardingIllustration';
import { StarterGuideCard } from '@/components/onboarding/StarterGuideCard';
import {
  useImportStarterLibrary,
  useOnboardingStatus,
  useSkipOnboarding,
  useStarterGuide,
} from '@/hooks/useOnboarding';
import { useAuthStore } from '@/stores/authStore';

export default function OnboardingPage() {
  const { session, loading } = useAuthStore();
  const setOnboardingDismissed = useAuthStore((s) => s.setOnboardingDismissed);
  const router = useRouter();
  const reduced = useReducedMotion();
  const { data: status, isLoading: statusLoading } = useOnboardingStatus();
  const { data: guide } = useStarterGuide();
  const skip = useSkipOnboarding();
  const importStarterLibrary = useImportStarterLibrary();
  // Once they've imported in this visit, stay on the success view even
  // though status.starterLibrarySeeded was already true for a revisit.
  const [justImported, setJustImported] = useState(false);

  useEffect(() => {
    if (!loading && !session) router.replace('/login');
  }, [loading, session, router]);

  if (loading || !session || statusLoading) return null;

  const showSuccess = justImported || status?.starterLibrarySeeded === true;

  // Lets the user navigate the rest of the app for this session without
  // being bounced straight back here - see authStore.onboardingDismissed.
  // The toggle in Settings is what makes this screen reappear for them.
  function proceedTo(path: string) {
    setOnboardingDismissed(true);
    router.push(path);
  }

  async function handleScratch() {
    try {
      await skip.mutateAsync();
      proceedTo('/exercises');
    } catch {
      toast.error('Could not start - please try again');
    }
  }

  async function handleStarterLibrary() {
    try {
      await importStarterLibrary.mutateAsync();
      setJustImported(true);
    } catch {
      toast.error('Could not import the Starter Library - please try again');
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <motion.div
        initial={reduced ? undefined : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="w-full max-w-lg"
      >
        {!showSuccess ? (
          <Card>
            <CardHeader className="items-center text-center">
              <OnboardingIllustration />
              <CardTitle className="font-heading text-xl">
                Welcome to MoveStack
              </CardTitle>
              <CardDescription>
                Small moves. Big progress. Start however you like.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <motion.button
                whileTap={{ scale: 0.98 }}
                disabled={importStarterLibrary.isPending}
                onClick={() => void handleStarterLibrary()}
                className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-left transition-colors hover:bg-emerald-500/10 disabled:opacity-60"
              >
                <Sparkles className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="font-medium">
                    {importStarterLibrary.isPending
                      ? 'Setting up your library...'
                      : 'Use Starter Library'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    20 researched exercises in two collections - Starter Set and
                    Workout Set - ready to explore and make your own.
                  </p>
                </div>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                disabled={skip.isPending}
                onClick={() => void handleScratch()}
                className="flex items-start gap-3 rounded-xl border p-4 text-left transition-colors hover:bg-accent/50 disabled:opacity-60"
              >
                <Dumbbell className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                <div>
                  <p className="font-medium">Start from Scratch</p>
                  <p className="text-sm text-muted-foreground">
                    Begin with an empty library and add your own exercises.
                  </p>
                </div>
              </motion.button>

              {status?.onboardingCompleted && (
                <p className="text-center text-xs text-muted-foreground">
                  Already set up your library?{' '}
                  <button
                    type="button"
                    onClick={() => proceedTo('/exercises')}
                    className="underline underline-offset-4 hover:text-foreground"
                  >
                    Continue to MoveStack
                  </button>
                  . Turn this screen off anytime in Settings.
                </p>
              )}
            </CardContent>
          </Card>
        ) : (
          <motion.div
            initial={reduced ? undefined : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="flex flex-col gap-4"
          >
            <Card className="border-emerald-500/30 bg-emerald-500/5">
              <CardContent className="flex flex-col items-center gap-2 py-6 text-center">
                <motion.div
                  initial={reduced ? undefined : { scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{
                    type: 'spring',
                    stiffness: 400,
                    damping: 15,
                    delay: 0.1,
                  }}
                >
                  <CheckCircle2 className="size-10 text-emerald-600 dark:text-emerald-400" />
                </motion.div>
                <h1 className="font-heading text-xl font-semibold">
                  {justImported
                    ? 'Your Starter Library is ready!'
                    : 'Your Starter Library'}
                </h1>
                <p className="text-sm text-muted-foreground">
                  20 exercises, two collections, and plenty of room to make them
                  your own.
                </p>
              </CardContent>
            </Card>

            {guide && (
              <StarterGuideCard
                guide={guide}
                onExploreStarterSet={() => proceedTo('/exercises')}
                onAddToToday={() => proceedTo('/exercises')}
              />
            )}

            <Button variant="ghost" onClick={() => proceedTo('/exercises')}>
              Continue to MoveStack
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Turn this screen off anytime in Settings.
            </p>
          </motion.div>
        )}
      </motion.div>
    </main>
  );
}
