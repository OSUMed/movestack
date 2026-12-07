'use client';

import { CollectionFilters } from '@/components/exercises/CollectionFilters';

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
import {
  filterAnalytics,
  nextSort,
  sortAnalytics,
  type AnalyticsCollection,
  type AnalyticsSortKey,
} from '@/lib/analyticsTable';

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
  good: 'text-[#2a7a68] dark:text-[#8fd7c6]',
  behind: 'text-[#c9674f] dark:text-[#f7a896]',
  no_target: 'text-muted-foreground',
};

function trendColor(delta: number) {
  if (delta > 0) return 'text-[#2a7a68] dark:text-[#8fd7c6]';
  if (delta < 0) return 'text-[#c9674f] dark:text-[#f7a896]';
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

/** One collection, as the mobile app's Progress view describes it: scored
 * against its own weekly target, or its activity alone when it has none. */
function CollectionCard({ c }: { c: AnalyticsCollection }) {
  const scored = c.score != null;
  const active = c.activeDays ?? 0;
  const detail = scored
    ? `${active} of ${c.expected} days`
    : c.sleeping
      ? 'Sleeping'
      : 'No weekly target';
  return (
    <motion.div whileHover={{ y: -2 }}>
      <Link
        href={`/collections/detail?id=${c.id}`}
        className="block rounded-xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="flex items-baseline justify-between gap-3">
          <p className="truncate text-sm font-medium">{c.name}</p>
          <p className="shrink-0 text-xs text-muted-foreground">
            {c.exerciseCount} exercise{c.exerciseCount === 1 ? '' : 's'}
          </p>
        </div>
        {scored ? (
          <div className="mt-1 flex items-baseline gap-0.5">
            <AnimatedNumber
              value={Math.round(c.score!)}
              className="font-heading text-4xl font-semibold"
            />
            <span className="font-heading text-4xl font-semibold">%</span>
          </div>
        ) : (
          <p className="mt-1 font-heading text-4xl font-semibold text-muted-foreground">
            —
          </p>
        )}
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
          <motion.div
            className="h-full rounded-full bg-primary"
            initial={false}
            animate={{
              width: `${scored ? Math.min(100, Math.max(0, c.score!)) : 0}%`,
            }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
          />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {detail} · Active {active} day{active === 1 ? '' : 's'}
        </p>
        <AnimatePresence mode="wait">
          {scored && c.deltaPp != null && (
            <motion.p
              key={Math.round(c.deltaPp * 10)}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              className={cn('mt-1 text-sm', trendColor(c.deltaPp))}
            >
              {c.deltaPp > 0 ? '↑' : c.deltaPp < 0 ? '↓' : '—'}{' '}
              {c.deltaPp > 0 ? '+' : ''}
              {Math.round(c.deltaPp)} pp versus prior period
            </motion.p>
          )}
        </AnimatePresence>
      </Link>
    </motion.div>
  );
}

type SortKey = AnalyticsSortKey;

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

  // Every collection, goals first (highest score first), then by name.
  const collectionCards = useMemo(
    () =>
      [...(data?.collections ?? [])].sort(
        (a, b) =>
          Number(b.score != null) - Number(a.score != null) ||
          (b.score ?? 0) - (a.score ?? 0) ||
          a.name.localeCompare(b.name),
      ),
    [data],
  );

  const rows = useMemo(
    () =>
      sortAnalytics(
        filterAnalytics(
          data?.exercises ?? [],
          {
            search,
            collectionId: collectionFilter === 'all' ? null : collectionFilter,
            pace: paceFilter,
          },
          (id) => collectionsById.get(id) ?? [],
        ),
        sortKey,
        sortAsc,
      ),
    [
      data,
      search,
      collectionFilter,
      paceFilter,
      sortKey,
      sortAsc,
      collectionsById,
    ],
  );

  function toggleSort(key: SortKey) {
    const next = nextSort({ key: sortKey, asc: sortAsc }, key);
    setSortKey(next.key);
    setSortAsc(next.asc);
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
            {collectionCards.map((c) => (
              <CollectionCard key={c.id} c={c} />
            ))}
            {collectionCards.length === 0 && (
              <p className="text-sm text-muted-foreground sm:col-span-3">
                No collections yet. Create one to track a weekly target.
              </p>
            )}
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
              items={{ all: 'All paces', good: 'Good pace', behind: 'Behind' }}
              onValueChange={(v) =>
                setPaceFilter((v as typeof paceFilter) ?? 'all')
              }
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Pace" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All paces</SelectItem>
                <SelectItem value="good">Good pace</SelectItem>
                <SelectItem value="behind">Behind</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {allCollections.length > 0 && (
            <CollectionFilters
              collections={allCollections}
              selected={collectionFilter === 'all' ? null : collectionFilter}
              onSelect={(id) => setCollectionFilter(id ?? 'all')}
            />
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
              fillPercent >= 100 ? 'bg-achievement' : 'bg-primary',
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
