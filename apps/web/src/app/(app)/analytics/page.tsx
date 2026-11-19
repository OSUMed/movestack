'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Moon,
  Search,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { AnimatedNumber } from '@/components/practice/MoveStackProgress';
import {
  useAnalytics,
  type AnalyticsDays,
  type AnalyticsExercise,
  type AnalyticsPace,
} from '@/hooks/useAnalytics';
import { useExercises } from '@/hooks/useExercises';
import { cn } from '@/lib/utils';

const TRACKED_COLLECTIONS = ['Foundations', 'Hip Mobility', 'Core & Stability'];
const PERIODS: AnalyticsDays[] = [7, 14, 28];

const PACE_LABEL: Record<AnalyticsPace, string> = {
  good: 'Good pace',
  behind: 'Behind',
  no_target: 'No target',
};
const PACE_ICON: Record<AnalyticsPace, typeof CheckCircle2> = {
  good: CheckCircle2,
  behind: Clock3,
  no_target: CircleDashed,
};
const PACE_COLOR: Record<AnalyticsPace, string> = {
  good: 'text-emerald-600 dark:text-emerald-400',
  behind: 'text-amber-600 dark:text-amber-400',
  no_target: 'text-muted-foreground',
};

function trendColor(delta: number) {
  if (delta > 0) return 'text-emerald-600 dark:text-emerald-400';
  if (delta < 0) return 'text-amber-600 dark:text-amber-400';
  return 'text-muted-foreground';
}

/** Sliding segmented control for the 7/14/28-day period, matching the
 * sidebar's shared-layoutId active-indicator pattern. */
function PeriodSelector({
  value,
  onChange,
}: {
  value: AnalyticsDays;
  onChange: (days: AnalyticsDays) => void;
}) {
  return (
    <div className="inline-flex gap-1 rounded-full border bg-muted/40 p-1">
      {PERIODS.map((days) => (
        <button
          key={days}
          type="button"
          onClick={() => onChange(days)}
          className="relative rounded-full px-4 py-1.5 text-sm font-medium"
        >
          {value === days && (
            <motion.div
              layoutId="analytics-period-pill"
              className="absolute inset-0 rounded-full bg-primary"
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            />
          )}
          <motion.span
            whileTap={{ scale: 0.94 }}
            className={cn(
              'relative z-10',
              value === days
                ? 'text-primary-foreground'
                : 'text-muted-foreground',
            )}
          >
            {days} days
          </motion.span>
        </button>
      ))}
    </div>
  );
}

function CollectionCard({
  name,
  score,
  deltaPp,
  exerciseCount,
}: {
  name: string;
  score: number | null | undefined;
  deltaPp: number | null | undefined;
  exerciseCount: number | undefined;
}) {
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="rounded-xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      <p className="text-sm font-medium text-muted-foreground">{name}</p>
      {score == null ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {exerciseCount === undefined
            ? 'No "{name}" collection yet.'.replace('{name}', name)
            : 'No exercises with a practice target in this collection yet.'}
        </p>
      ) : (
        <>
          <div className="mt-1 flex items-baseline gap-0.5">
            <AnimatedNumber
              value={Math.round(score)}
              className="font-heading text-4xl font-semibold"
            />
            <span className="font-heading text-4xl font-semibold">%</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full rounded-full bg-primary"
              initial={false}
              animate={{ width: `${Math.min(100, Math.max(0, score))}%` }}
              transition={{ type: 'spring', stiffness: 120, damping: 22 }}
            />
          </div>
          <AnimatePresence mode="wait">
            {deltaPp != null && (
              <motion.p
                key={Math.round(deltaPp * 10)}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className={cn('mt-2 text-sm', trendColor(deltaPp))}
              >
                {deltaPp > 0 ? '↑' : deltaPp < 0 ? '↓' : '—'}{' '}
                {deltaPp > 0 ? '+' : ''}
                {Math.round(deltaPp)} pp versus prior period
              </motion.p>
            )}
          </AnimatePresence>
        </>
      )}
    </motion.div>
  );
}

type SortKey =
  | 'shortfall'
  | 'name'
  | 'current'
  | 'delta'
  | 'pace'
  | 'frequency'
  | 'priority';

function SortHeader({
  k,
  sortKey,
  sortAsc,
  onToggle,
  children,
}: {
  k: SortKey;
  sortKey: SortKey;
  sortAsc: boolean;
  onToggle: (k: SortKey) => void;
  children: React.ReactNode;
}) {
  const active = sortKey === k;
  return (
    <button
      type="button"
      onClick={() => onToggle(k)}
      className={cn(
        'flex items-center gap-1 text-xs font-medium tracking-wide uppercase',
        active ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      {children}
      {active &&
        (sortAsc ? (
          <ArrowUp className="size-3" />
        ) : (
          <ArrowDown className="size-3" />
        ))}
    </button>
  );
}

const PACE_RANK: Record<AnalyticsPace, number> = {
  behind: 0,
  no_target: 1,
  good: 2,
};

export default function AnalyticsPage() {
  const [days, setDays] = useState<AnalyticsDays>(14);
  const [includeSleeping, setIncludeSleeping] = useState(false);
  const { data, isLoading, isError } = useAnalytics(days, includeSleeping);
  const { data: exercises } = useExercises(undefined, 'all');

  const [search, setSearch] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('all');
  const [paceFilter, setPaceFilter] = useState<'all' | 'good' | 'behind'>(
    'all',
  );
  const [sortKey, setSortKey] = useState<SortKey>('shortfall');
  const [sortAsc, setSortAsc] = useState(false);

  const collectionsById = useMemo(() => {
    const map = new Map<string, { id: string; name: string }[]>();
    (exercises ?? []).forEach((e) => {
      map.set(
        e.id,
        (e.collectionExercises ?? []).map((ce) => ce.collection),
      );
    });
    return map;
  }, [exercises]);

  const allCollections = useMemo(() => {
    const m = new Map<string, string>();
    (exercises ?? []).forEach((e) =>
      e.collectionExercises?.forEach(({ collection }) =>
        m.set(collection.id, collection.name),
      ),
    );
    return Array.from(m.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [exercises]);

  function cardFor(trackedName: string) {
    const match = data?.collections.find(
      (c) => c.name.trim().toLowerCase() === trackedName.toLowerCase(),
    );
    return match;
  }
  const collectionsExist = (data?.collections.length ?? 0) > 0;

  const rows = useMemo(() => {
    let list = data?.exercises ?? [];
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((e) => e.name.toLowerCase().includes(q));
    }
    if (collectionFilter !== 'all') {
      list = list.filter((e) =>
        (collectionsById.get(e.exerciseId) ?? []).some(
          (c) => c.id === collectionFilter,
        ),
      );
    }
    if (paceFilter !== 'all') {
      list = list.filter((e) => e.pace === paceFilter);
    }
    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'current':
          cmp = a.current - b.current;
          break;
        case 'delta':
          cmp = a.delta - b.delta;
          break;
        case 'pace':
          cmp = PACE_RANK[a.pace] - PACE_RANK[b.pace];
          break;
        case 'frequency':
          cmp = a.frequency.localeCompare(b.frequency);
          break;
        case 'priority':
          cmp = a.priority - b.priority;
          break;
        case 'shortfall':
        default: {
          const shortfallA = a.expected - a.current;
          const shortfallB = b.expected - b.current;
          cmp = shortfallB - shortfallA;
          if (cmp === 0) cmp = a.priority - b.priority;
          break;
        }
      }
      return sortAsc ? cmp : -cmp;
    });
    return sorted;
  }, [
    data,
    search,
    collectionFilter,
    paceFilter,
    sortKey,
    sortAsc,
    collectionsById,
  ]);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  }

  return (
    <div className="space-y-6">
      <div
        data-tour="tour-analytics"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div>
          <h1 className="font-heading text-2xl font-semibold">Analytics</h1>
          <p className="text-sm text-muted-foreground">
            What you&apos;re keeping up with, and what needs attention.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <PeriodSelector value={days} onChange={setDays} />
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={includeSleeping}
              onChange={(e) => setIncludeSleeping(e.target.checked)}
              className="size-3.5"
            />
            Include sleeping exercises
          </label>
        </div>
      </div>

      {isError && <p className="text-destructive">Could not load analytics.</p>}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      ) : (
        !isError && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {TRACKED_COLLECTIONS.map((name) => {
              const card = cardFor(name);
              return (
                <CollectionCard
                  key={name}
                  name={name}
                  score={card?.score}
                  deltaPp={card?.deltaPp}
                  exerciseCount={
                    collectionsExist
                      ? card
                        ? card.exerciseCount
                        : -1
                      : undefined
                  }
                />
              );
            })}
          </div>
        )
      )}

      {!isError && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative max-w-xs flex-1">
              <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search exercises..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Select
              value={paceFilter}
              onValueChange={(v) =>
                setPaceFilter((v as typeof paceFilter) ?? 'all')
              }
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Pace" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                <SelectItem value="good">Good pace</SelectItem>
                <SelectItem value="behind">Behind</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {allCollections.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCollectionFilter('all')}
                className={cn(
                  'rounded-full px-3 py-1 text-sm transition-colors',
                  collectionFilter === 'all'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground hover:bg-muted/80',
                )}
              >
                All
              </button>
              {allCollections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() =>
                    setCollectionFilter((prev) =>
                      prev === c.id ? 'all' : c.id,
                    )
                  }
                  className={cn(
                    'rounded-full px-3 py-1 text-sm transition-colors',
                    collectionFilter === c.id
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80',
                  )}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-14 rounded-md" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">
              No exercises match.
            </p>
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <div className="grid grid-cols-[1fr_120px_90px_120px] gap-3 border-b bg-muted/30 px-4 py-2.5">
                <SortHeader
                  k="name"
                  sortKey={sortKey}
                  sortAsc={sortAsc}
                  onToggle={toggleSort}
                >
                  Exercise
                </SortHeader>
                <SortHeader
                  k="current"
                  sortKey={sortKey}
                  sortAsc={sortAsc}
                  onToggle={toggleSort}
                >
                  Done
                </SortHeader>
                <SortHeader
                  k="delta"
                  sortKey={sortKey}
                  sortAsc={sortAsc}
                  onToggle={toggleSort}
                >
                  vs Prior
                </SortHeader>
                <SortHeader
                  k="pace"
                  sortKey={sortKey}
                  sortAsc={sortAsc}
                  onToggle={toggleSort}
                >
                  Pace
                </SortHeader>
              </div>
              <motion.div layout className="divide-y">
                <AnimatePresence initial={false}>
                  {rows.map((e) => (
                    <ExerciseRow key={e.exerciseId} exercise={e} />
                  ))}
                </AnimatePresence>
              </motion.div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ExerciseRow({ exercise: e }: { exercise: AnalyticsExercise }) {
  const PaceIcon = PACE_ICON[e.pace];
  const fillPercent =
    e.expected > 0 ? Math.min(100, (e.current / e.expected) * 100) : 0;
  return (
    <motion.div
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="grid grid-cols-[1fr_120px_90px_120px] items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
    >
      <Link
        href={`/exercises/detail?id=${e.exerciseId}`}
        className={cn(
          'flex min-w-0 items-center gap-1.5 truncate font-medium hover:underline',
          e.sleeping && 'text-muted-foreground',
        )}
      >
        {e.sleeping && <Moon className="size-3.5 shrink-0" />}
        <span className="truncate">{e.name}</span>
      </Link>
      <div>
        <p className="text-sm tabular-nums">
          {e.current} / {e.expected}
        </p>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <motion.div
            className={cn(
              'h-full rounded-full',
              fillPercent >= 100 ? 'bg-emerald-500' : 'bg-amber-500',
            )}
            initial={false}
            animate={{ width: `${fillPercent}%` }}
            transition={{ type: 'spring', stiffness: 140, damping: 24 }}
          />
        </div>
      </div>
      <div className="text-sm tabular-nums">
        {e.insufficientHistory ? (
          <span className="text-muted-foreground">New</span>
        ) : (
          <motion.span
            key={e.delta}
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 500, damping: 24 }}
            className={trendColor(e.delta)}
          >
            {e.delta > 0 ? '↑ +' : e.delta < 0 ? '↓ ' : '— '}
            {e.delta !== 0 ? e.delta : 0}
          </motion.span>
        )}
      </div>
      <div
        className={cn('flex items-center gap-1.5 text-sm', PACE_COLOR[e.pace])}
      >
        <PaceIcon className="size-3.5" />
        {PACE_LABEL[e.pace]}
      </div>
    </motion.div>
  );
}
