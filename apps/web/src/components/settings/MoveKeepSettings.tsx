'use client';

import { useState } from 'react';
import { PlayCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDay } from '@/hooks/useDay';
import {
  useFoundationsStatus,
  useInstallFoundations,
} from '@/hooks/useFoundations';
import {
  useImportStarterLibrary,
  useOnboardingStatus,
} from '@/hooks/useOnboarding';
import { useClearFutureSchedule } from '@/hooks/usePlan';
import { resetHourLabel } from '@/lib/day';
import {
  installSummary,
  TUTORIALS,
  tutorialUrl,
  type FoundationResolutions,
  type FoundationsInstallReport,
  type TutorialId,
} from '@/lib/foundations';
import { cn } from '@/lib/utils';

/** The mobile app's Settings sections, ported to web cards. */

export function LearnSettings() {
  const [playing, setPlaying] = useState<TutorialId | null>(null);
  const url = playing
    ? tutorialUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '', playing)
    : null;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Learn MoveKeep</CardTitle>
        <p className="text-sm text-muted-foreground">
          Short videos on collecting, scheduling and reviewing your practice.
        </p>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {(Object.keys(TUTORIALS) as TutorialId[]).map((id) => (
          <Button key={id} variant="outline" onClick={() => setPlaying(id)}>
            <PlayCircle />
            {TUTORIALS[id].title}
          </Button>
        ))}
      </CardContent>
      <Dialog
        open={!!playing}
        onOpenChange={(open) => !open && setPlaying(null)}
      >
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{playing && TUTORIALS[playing].title}</DialogTitle>
          </DialogHeader>
          {url ? (
            <video
              key={url}
              src={url}
              controls
              autoPlay
              muted
              playsInline
              className="aspect-video w-full rounded-lg bg-black"
            />
          ) : (
            <p className="text-sm text-muted-foreground">Video unavailable.</p>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export function DaySettings() {
  const { day, setResetHour } = useDay();
  const hour = day.data?.dayResetHour;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Day</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4">
        <div>
          <label htmlFor="day-reset" className="text-sm font-medium">
            Day resets at
          </label>
          <p className="text-xs text-muted-foreground">
            Until then, today stays today, even past midnight.
          </p>
        </div>
        <select
          id="day-reset"
          className="h-9 rounded-lg border border-input bg-background px-3 text-sm"
          value={hour ?? ''}
          disabled={hour === undefined || setResetHour.isPending}
          onChange={(e) =>
            setResetHour.mutate(Number(e.target.value), {
              onError: () => toast.error('Could not save. Please try again.'),
            })
          }
        >
          {hour === undefined && <option value="">-</option>}
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={h}>
              {resetHourLabel(h)}
            </option>
          ))}
        </select>
      </CardContent>
    </Card>
  );
}

function StarterLibrarySection() {
  const status = useOnboardingStatus();
  const add = useImportStarterLibrary();
  const imported = status.data?.starterLibrarySeeded;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Starter Library</h3>
      <p className="text-sm text-muted-foreground">
        {imported
          ? 'This pack has already been added to your account.'
          : 'Add 20 sample exercises in two collections from the MoveKeep starter pack.'}
      </p>
      {!imported && (
        <Button
          variant="outline"
          className="self-start"
          disabled={add.isPending || status.isPending}
          onClick={() =>
            status.isError ? void status.refetch() : add.mutate()
          }
        >
          {add.isPending
            ? 'Adding…'
            : status.isPending
              ? 'Checking…'
              : status.isError
                ? 'Retry'
                : 'Add Starter Library'}
        </Button>
      )}
      {!imported && (status.isError || add.isError) && (
        <p role="alert" className="text-sm text-destructive">
          Could not reach your library. Please try again.
        </p>
      )}
    </section>
  );
}

/** Dry run first, so near-matches are decided before anything is written.
 * Unanswered near-matches stay separate: never a silent merge. */
function FoundationsSection() {
  const status = useFoundationsStatus();
  const install = useInstallFoundations();
  const [preview, setPreview] = useState<FoundationsInstallReport | null>(null);
  const [resolutions, setResolutions] = useState<FoundationResolutions>({});
  const installed = status.data?.installed;
  const flagged = preview?.exercises.filter((e) => e.flagged?.length) ?? [];

  function review() {
    install.mutate(
      { dryRun: true },
      {
        onSuccess: (report) => {
          setResolutions({});
          setPreview(report);
        },
      },
    );
  }

  function confirm() {
    install.mutate(
      { dryRun: false, resolutions },
      {
        onSuccess: () => {
          setPreview(null);
          toast.success('Foundations added to your library');
        },
      },
    );
  }

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-medium">Foundations</h3>
      <p className="text-sm text-muted-foreground">
        {installed
          ? `Version ${status.data?.installedVersion} is in your library - ${status.data?.collectionCount} foundation collections. Edit them like any other.`
          : preview
            ? installSummary(preview)
            : 'Add 14 foundation collections with a short workout for each - feet, hips, trunk, shoulders and more. Uses your existing exercises where they match.'}
      </p>

      {!installed && preview && flagged.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <p className="text-xs text-muted-foreground">
            {flagged.length === 1
              ? 'One looks similar to an exercise you have:'
              : `${flagged.length} look similar to exercises you have:`}
          </p>
          {flagged.map((item) => (
            <div key={item.key} className="flex flex-col gap-1.5">
              <p className="text-sm font-medium">{item.name}</p>
              <div className="flex flex-wrap gap-1.5">
                <Choice
                  label="Keep separate"
                  selected={!resolutions[item.key]}
                  onClick={() =>
                    setResolutions((old) => {
                      const next = { ...old };
                      delete next[item.key];
                      return next;
                    })
                  }
                />
                {item.flagged!.map((candidate) => (
                  <Choice
                    key={candidate.id}
                    label={`Use ${candidate.name}`}
                    selected={resolutions[item.key] === candidate.id}
                    onClick={() =>
                      setResolutions((old) => ({
                        ...old,
                        [item.key]: candidate.id,
                      }))
                    }
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!installed && (
        <div className="flex gap-2">
          <Button
            variant={preview ? 'default' : 'outline'}
            disabled={install.isPending || status.isPending}
            onClick={() =>
              status.isError
                ? void status.refetch()
                : preview
                  ? confirm()
                  : review()
            }
          >
            {install.isPending
              ? preview
                ? 'Installing…'
                : 'Checking your library…'
              : status.isPending
                ? 'Checking…'
                : status.isError
                  ? 'Retry'
                  : preview
                    ? 'Install Foundations'
                    : 'Review Foundations'}
          </Button>
          {preview && !install.isPending && (
            <Button variant="ghost" onClick={() => setPreview(null)}>
              Not now
            </Button>
          )}
        </div>
      )}
      {!installed && (status.isError || install.isError) && (
        <p role="alert" className="text-sm text-destructive">
          {status.isError
            ? 'Could not check Foundations.'
            : 'Could not reach your library. Please try again.'}
        </p>
      )}
    </section>
  );
}

function Choice({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1 text-xs transition-colors',
        selected
          ? 'border-primary bg-primary text-primary-foreground'
          : 'hover:bg-muted',
      )}
    >
      {label}
    </button>
  );
}

export function LibrarySettings() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Library</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <StarterLibrarySection />
        <FoundationsSection />
      </CardContent>
    </Card>
  );
}

export function PlanSettings() {
  const clear = useClearFutureSchedule();
  const [confirming, setConfirming] = useState(false);
  function run() {
    clear.mutate(Intl.DateTimeFormat().resolvedOptions().timeZone, {
      onSuccess: ({ count }) => {
        setConfirming(false);
        toast.success(
          count
            ? `Cleared ${count} scheduled item${count === 1 ? '' : 's'}`
            : 'Nothing was scheduled',
        );
      },
      onError: () => toast.error('Could not clear. Please try again.'),
    });
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Plan</CardTitle>
      </CardHeader>
      <CardContent className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Clear future schedule</p>
          <p className="text-xs text-muted-foreground">
            Removes everything scheduled from today onward. Logged exercises are
            kept.
          </p>
        </div>
        {confirming ? (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={clear.isPending}
              onClick={run}
            >
              {clear.isPending ? 'Clearing…' : 'Clear'}
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)}>
            Clear…
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
