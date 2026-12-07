'use client';

import { CollectionFilters } from '@/components/exercises/CollectionFilters';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, Reorder } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Clock3,
  GripVertical,
  Moon,
  Search,
  Star,
} from 'lucide-react';
import { PracticeCalendar } from '@/components/analytics/PracticeCalendar';
import { Button } from '@/components/ui/button';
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
import {
  EMPTY_SPOTLIGHT,
  moveInOrder,
  orderCollections,
  resolveSpotlight,
  toggleSpotlightCollection,
  toggleSpotlightExercise,
} from '@/lib/spotlight';
import { useAnalyticsPrefsStore } from '@/stores/analyticsPrefsStore';
import { useAuthStore } from '@/stores/authStore';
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
function SpotlightStar({
  on,
  name,
  onToggle,
  className,
}: {
  on: boolean;
  name: string;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={
        on ? `Remove ${name} from Spotlight` : `Add ${name} to Spotlight`
      }
      onClick={onToggle}
      className={cn(
        'rounded-full p-1 transition-colors hover:bg-muted',
        on ? 'text-achievement' : 'text-muted-foreground',
        className,
      )}
    >
      <Star className={cn('size-4', on && 'fill-current')} />
    </button>
  );
}

function CollectionCard({
  c,
  spotlighted,
  onToggleSpotlight,
}: {
  c: AnalyticsCollection;
  spotlighted: boolean;
  onToggleSpotlight: () => void;
}) {
  const scored = c.score != null;
  const active = c.activeDays ?? 0;
  const detail = scored
    ? `${active} of ${c.expected} days`
    : c.sleeping
      ? 'Sleeping'
      : 'No weekly target';
  return (
    <motion.div whileHover={{ y: -2 }} className="relative">
      <SpotlightStar
        on={spotlighted}
        name={c.name}
        onToggle={onToggleSpotlight}
        className="absolute top-3 right-3 z-10"
      />
      <Link
        href={`/collections/detail?id=${c.id}`}
        className="block rounded-xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md"
      >
        <div className="pr-8">
          <p className="truncate text-sm font-medium">{c.name}</p>
          <p className="text-xs text-muted-foreground">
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
  const [view, setView] = useState<'progress' | 'calendar'>('progress');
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

  // Spotlight and the custom collection order: saved in this browser for
  // this account, as the mobile app saves them on the device.
  const user = useAuthStore((s) => s.session?.user.id) ?? '';
  const selection = useAnalyticsPrefsStore(
    (s) => s.spotlight[user] ?? EMPTY_SPOTLIGHT,
  );
  const order = useAnalyticsPrefsStore((s) => s.collectionOrder[user]);
  const setSpotlight = useAnalyticsPrefsStore((s) => s.setSpotlight);
  const setCollectionOrder = useAnalyticsPrefsStore(
    (s) => s.setCollectionOrder,
  );
  const spotlightEmpty =
    selection.exercises.length === 0 && selection.collections.length === 0;
  // Opens on Spotlight once anything is spotlighted; the switch overrides
  // that for this visit only.
  const [viewOverride, setViewOverride] = useState<'spotlight' | 'all' | null>(
    null,
  );
  const spotlightOnly =
    (viewOverride ?? (spotlightEmpty ? 'all' : 'spotlight')) === 'spotlight';
  const [arranging, setArranging] = useState(false);

  // Saved custom order first, then by name (never rewritten by filtering).
  const orderedCollections = useMemo(
    () => orderCollections(data?.collections ?? [], order ?? []),
    [data, order],
  );
  const collectionCards = spotlightOnly
    ? orderedCollections.filter((c) => selection.collections.includes(c.id))
    : orderedCollections;
  const spotlightIds = useMemo(
    () =>
      resolveSpotlight(
        selection,
        (data?.exercises ?? []).map((e) => e.exerciseId),
        (id) => (collectionsById.get(id) ?? []).map((c) => c.id),
      ),
    [selection, data, collectionsById],
  );

  const rows = useMemo(
    () =>
      sortAnalytics(
        filterAnalytics(
          spotlightOnly
            ? (data?.exercises ?? []).filter((e) =>
                spotlightIds.has(e.exerciseId),
              )
            : (data?.exercises ?? []),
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
      spotlightOnly,
      spotlightIds,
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
        <Segmented
          label="Analytics view"
          value={view}
          onChange={setView}
          options={[
            { value: 'progress', label: 'Progress' },
            { value: 'calendar', label: 'Calendar' },
          ]}
        />
      </div>

      {view === 'calendar' ? (
        <PracticeCalendar />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Segmented
              label="Show"
              value={spotlightOnly ? 'spotlight' : 'all'}
              onChange={setViewOverride}
              options={[
                { value: 'spotlight', label: 'Spotlight' },
                { value: 'all', label: 'View all' },
              ]}
            />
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

          {isError && (
            <p className="text-destructive">Could not load analytics.</p>
          )}

          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-36 rounded-xl" />
              ))}
            </div>
          ) : (
            !isError && (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm font-medium text-muted-foreground">
                    Collections
                  </h2>
                  {orderedCollections.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-pressed={arranging}
                      onClick={() => setArranging((a) => !a)}
                    >
                      {arranging ? 'Done arranging' : 'Arrange'}
                    </Button>
                  )}
                </div>
                {arranging ? (
                  <ArrangeCollections
                    collections={orderedCollections}
                    onChange={(ids) => setCollectionOrder(user, ids)}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {collectionCards.map((c) => (
                      <CollectionCard
                        key={c.id}
                        c={c}
                        spotlighted={selection.collections.includes(c.id)}
                        onToggleSpotlight={() =>
                          setSpotlight(
                            user,
                            toggleSpotlightCollection(selection, c.id),
                          )
                        }
                      />
                    ))}
                    {collectionCards.length === 0 && (
                      <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-3">
                        {spotlightOnly
                          ? spotlightEmpty
                            ? 'Nothing in your Spotlight yet. Star a collection or exercise in View all to keep it here.'
                            : 'No collections in your Spotlight. Starred exercises are below.'
                          : 'No collections yet. Create one to track a weekly target.'}
                      </p>
                    )}
                  </div>
                )}
              </section>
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
                  items={{
                    all: 'All paces',
                    good: 'Good pace',
                    behind: 'Behind',
                  }}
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
                  selected={
                    collectionFilter === 'all' ? null : collectionFilter
                  }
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
                        <ExerciseRow
                          key={e.exerciseId}
                          exercise={e}
                          spotlighted={selection.exercises.includes(
                            e.exerciseId,
                          )}
                          onToggleSpotlight={() =>
                            setSpotlight(
                              user,
                              toggleSpotlightExercise(selection, e.exerciseId),
                            )
                          }
                        />
                      ))}
                    </AnimatePresence>
                  </motion.div>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-fit gap-1 rounded-full bg-muted p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-full px-3 py-1 text-sm transition-colors',
            value === o.value
              ? 'bg-background font-medium shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Drag (or use the arrows) to set the order collections appear in. */
function ArrangeCollections({
  collections,
  onChange,
}: {
  collections: AnalyticsCollection[];
  onChange: (ids: string[]) => void;
}) {
  const ids = collections.map((c) => c.id);
  const byId = new Map(collections.map((c) => [c.id, c]));
  return (
    <Reorder.Group
      axis="y"
      values={ids}
      onReorder={onChange}
      className="divide-y rounded-xl border bg-card"
      aria-label="Arrange collections"
    >
      {ids.map((id, i) => (
        <Reorder.Item
          key={id}
          value={id}
          className="flex cursor-grab items-center gap-3 bg-card px-4 py-2.5 text-sm active:cursor-grabbing"
        >
          <GripVertical className="size-4 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate">{byId.get(id)?.name}</span>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Move ${byId.get(id)?.name} up`}
            disabled={i === 0}
            onClick={() => onChange(moveInOrder(ids, id, -1))}
          >
            <ChevronUp />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Move ${byId.get(id)?.name} down`}
            disabled={i === ids.length - 1}
            onClick={() => onChange(moveInOrder(ids, id, 1))}
          >
            <ChevronDown />
          </Button>
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}

function ExerciseRow({
  exercise: e,
  spotlighted,
  onToggleSpotlight,
}: {
  exercise: AnalyticsExercise;
  spotlighted: boolean;
  onToggleSpotlight: () => void;
}) {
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
      <div className="flex min-w-0 items-center gap-1">
        <SpotlightStar
          on={spotlighted}
          name={e.name}
          onToggle={onToggleSpotlight}
        />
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
      </div>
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
