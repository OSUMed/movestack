'use client';

import { ExternalLink } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import type { StarterGuide } from '@/hooks/useOnboarding';

/**
 * The curated "movement starter guide" - shown once right after a
 * successful Starter Library import, and again as a standing, dismissible
 * entry at the top of Exercises for anyone who imported it. Same content
 * either way; only the surrounding actions differ.
 */
export function StarterGuideCard({
  guide,
  onExploreStarterSet,
  onExploreWorkoutSet,
  onAddToToday,
  onTryFocusBasket,
}: {
  guide: StarterGuide;
  onExploreStarterSet?: () => void;
  onExploreWorkoutSet?: () => void;
  onAddToToday?: () => void;
  onTryFocusBasket?: () => void;
}) {
  return (
    <Card className="overflow-hidden border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 via-transparent to-transparent">
      <CardHeader>
        <CardTitle className="font-heading text-lg">{guide.title}</CardTitle>
        <CardDescription>{guide.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="flex flex-col gap-1.5 text-sm text-muted-foreground">
          {guide.steps.map((step, i) => (
            <li key={step} className="flex gap-2">
              <span className="font-medium text-primary">{i + 1}.</span>
              {step}
            </li>
          ))}
        </ol>

        <motion.a
          href={guide.featuredGuide.url}
          target="_blank"
          rel="noreferrer"
          whileTap={{ scale: 0.98 }}
          className="flex items-start gap-3 rounded-lg border bg-background p-3 transition-colors hover:border-emerald-500/40 hover:bg-emerald-500/5"
        >
          <ExternalLink className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{guide.featuredGuide.title}</p>
            <p className="text-xs text-muted-foreground">
              {guide.featuredGuide.provider} &middot;{' '}
              {guide.featuredGuide.description}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {guide.featuredGuide.label}
            </p>
          </div>
        </motion.a>

        <a
          href={guide.secondaryGuide.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <ExternalLink className="size-3.5" />
          {guide.secondaryGuide.label} ({guide.secondaryGuide.provider})
        </a>

        <p className="text-xs text-muted-foreground italic">{guide.footnote}</p>

        <div className="flex flex-wrap gap-2 pt-1">
          {onExploreStarterSet && (
            <Button size="sm" variant="outline" onClick={onExploreStarterSet}>
              Explore Starter Set
            </Button>
          )}
          {onExploreWorkoutSet && (
            <Button size="sm" variant="outline" onClick={onExploreWorkoutSet}>
              Explore Workout Set
            </Button>
          )}
          {onAddToToday && (
            <Button size="sm" variant="outline" onClick={onAddToToday}>
              Add exercises to Today
            </Button>
          )}
          {onTryFocusBasket && (
            <Button size="sm" variant="outline" onClick={onTryFocusBasket}>
              Try Focus Basket
            </Button>
          )}
          {!onExploreStarterSet && (
            <Button size="sm" render={<Link href="/exercises" />}>
              Explore Exercises
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
