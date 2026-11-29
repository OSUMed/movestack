import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { SwipeRow, type SwipeAction } from '@/components/quiet/SwipeRow';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { ContextMenuTrigger } from '@/components/quiet/ContextMenu';
import { exerciseMenuGroups } from '@/lib/exerciseMenu';
import {
  adherence14,
  goalLine,
  secondaryLine,
  type LibraryStats,
} from '@/lib/library';
import type { Exercise } from '@/lib/types';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

const STATUS_COLOR = (q: QuietPalette, s?: LibraryStats['status14']) =>
  s === 'on_track'
    ? q.strongAccent
    : s === 'needs_attention'
      ? q.motif
      : q.divider;

/**
 * One exercise in the Library: name first, then one quiet line of frequency,
 * 14-day count and status, with a small adherence indicator. Tap opens it;
 * swipe right adds it to Today, swipe left toggles Focus; a long press
 * offers everything else. In Select mode it becomes a checkable row.
 */
export function ExerciseRow({
  exercise,
  stats,
  onToday,
  inFocus,
  selecting,
  selected,
  onToggleSelect,
  onAddToday,
  onToggleFocus,
  onLog,
  onSleep,
  spotlighted,
  onToggleSpotlight,
}: {
  exercise: Exercise;
  stats: LibraryStats | undefined;
  onToday: boolean;
  inFocus: boolean;
  selecting: boolean;
  selected: boolean;
  onToggleSelect: () => void;
  onAddToday: () => void;
  onToggleFocus: () => void;
  onLog: () => void;
  onSleep: () => void;
  spotlighted: boolean;
  onToggleSpotlight: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const router = useRouter();
  // The weekly target and priority lead; the target is shown there, so the
  // practice line after it leaves it out.
  const rest = secondaryLine(stats && { ...stats, targetPerWeek: 0 });
  const meta = [goalLine(exercise.targetPerWeek, exercise.priority), rest]
    .filter(Boolean)
    .join(' · ');
  const adherence = adherence14(stats);
  const open = () => router.push(`/exercises/${exercise.id}`);

  const menu = () =>
    exerciseMenuGroups({
      inFocus,
      onLog,
      onAddToday: onToday ? undefined : onAddToday,
      onToggleFocus,
      onEdit: () =>
        router.push({
          pathname: '/exercise-edit',
          params: { id: exercise.id },
        }),
      onCollections: () =>
        router.push({
          pathname: '/exercise-edit',
          params: { id: exercise.id, focus: 'collections' },
        }),
      onSleep,
      spotlighted,
      onToggleSpotlight,
    });

  const left: SwipeAction[] = onToday
    ? []
    : [
        {
          label: 'Today',
          icon: { ios: 'calendar.badge.plus', android: 'event', web: 'event' },
          tone: 'primary',
          onPress: onAddToday,
        },
      ];
  const right: SwipeAction[] = [
    {
      label: inFocus ? 'Unfocus' : 'Focus',
      icon: inFocus
        ? { ios: 'minus.circle', android: 'remove', web: 'remove' }
        : {
            ios: 'scope',
            android: 'center_focus_strong',
            web: 'center_focus_strong',
          },
      tone: 'quiet',
      onPress: onToggleFocus,
    },
  ];

  const body = (
    <ContextMenuTrigger
      menuLabel={exercise.name}
      menu={menu}
      menuDisabled={selecting}
      onPress={selecting ? onToggleSelect : open}
      accessibilityRole={selecting ? 'checkbox' : 'button'}
      accessibilityState={selecting ? { checked: selected } : undefined}
      accessibilityLabel={`${exercise.name}${meta ? `. ${meta}` : ''}`}
      accessibilityHint={
        selecting ? undefined : 'Opens the exercise. Long press for more.'
      }
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: q.surface },
      ]}
    >
      {selecting ? (
        <View
          style={[
            styles.check,
            selected && {
              backgroundColor: q.strongAccent,
              borderColor: q.strongAccent,
            },
          ]}
        >
          {selected && (
            <SymbolView
              name={{ ios: 'checkmark', android: 'check', web: 'check' }}
              size={12}
              weight="semibold"
              tintColor={q.onAccent}
            />
          )}
        </View>
      ) : (
        <View
          style={[
            styles.dot,
            { backgroundColor: STATUS_COLOR(q, stats?.status14) },
          ]}
          accessibilityElementsHidden
        />
      )}
      <View style={styles.text}>
        <Text style={styles.name} numberOfLines={2}>
          {exercise.name}
        </Text>
        {(meta || adherence !== null) && (
          <View style={styles.metaRow}>
            {meta ? (
              <Text style={styles.meta} numberOfLines={1}>
                {meta}
              </Text>
            ) : null}
            {adherence !== null && (
              <View style={styles.bar} accessibilityElementsHidden>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.min(100, adherence)}%` },
                  ]}
                />
              </View>
            )}
          </View>
        )}
      </View>
      {!selecting && (onToday || inFocus) && (
        <View style={styles.badges} accessibilityElementsHidden>
          {onToday && (
            <SymbolView
              name={{ ios: 'sun.max', android: 'wb_sunny', web: 'wb_sunny' }}
              size={14}
              tintColor={q.secondary}
            />
          )}
          {inFocus && (
            <SymbolView
              name={{
                ios: 'scope',
                android: 'center_focus_strong',
                web: 'center_focus_strong',
              }}
              size={14}
              tintColor={q.secondary}
            />
          )}
        </View>
      )}
    </ContextMenuTrigger>
  );

  if (selecting) return body;
  return (
    <SwipeRow left={left} right={right}>
      {body}
    </SwipeRow>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: layout.rowMinHeight,
      paddingVertical: layout.rowVerticalPadding,
      columnGap: space[3],
      backgroundColor: q.background,
    },
    dot: { width: 6, height: 6, borderRadius: 3 },
    check: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: stroke.control,
      borderColor: q.secondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    text: { flex: 1, gap: layout.rowGap },
    name: { ...type('title'), color: q.text },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[2],
    },
    meta: { ...type('meta'), color: q.secondary, flexShrink: 1 },
    bar: {
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: q.accentSoft,
      overflow: 'hidden',
    },
    barFill: { height: 4, backgroundColor: q.strongAccent },
    badges: { flexDirection: 'row', columnGap: space[1] },
  });
