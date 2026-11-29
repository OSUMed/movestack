import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AnimatedBar } from '@/components/quiet/AnimatedBar';
import { useFoundationsOverview } from '@/hooks/useFoundations';
import { usePracticeActions } from '@/hooks/usePracticeActions';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  coverageLine,
  neglectedFoundations,
  type FoundationCoverage as Coverage,
} from '@/lib/foundations';
import {
  layout,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import { FoundationWorkoutRow } from './FoundationWorkoutRow';

const NEGLECTED_SHOWN = 3;

/**
 * Analytics' Foundation Coverage: how many foundations got practice this
 * week (Monday-start, completed logs only), the ones most in need, and up to
 * three workouts for them. Rows open the existing collection drill-down.
 * Renders nothing until Foundations is installed.
 */
export function FoundationCoverage({
  onOpenCollection,
}: {
  onOpenCollection: (collectionId: string) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const overview = useFoundationsOverview();
  const actions = usePracticeActions();
  const [showAll, setShowAll] = useState(false);
  const data = overview.data;
  if (!data?.installed) return null;

  const neglected = neglectedFoundations(data.collections, data.today);
  const rows = showAll ? data.collections : neglected.slice(0, NEGLECTED_SHOWN);
  const percent = data.total ? (data.covered / data.total) * 100 : 0;

  return (
    <View style={styles.section}>
      <View style={styles.rule} />
      <View style={styles.head}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Foundations
        </Text>
        <Text style={styles.value}>
          {data.covered} of {data.total}
        </Text>
      </View>
      <AnimatedBar percent={percent} />
      <Text style={styles.meta}>
        {data.covered === data.total
          ? 'Every foundation practiced this week'
          : 'Practiced this week'}
      </Text>

      {rows.length > 0 && (
        <View>
          {!showAll && <Text style={styles.label}>Needs attention</Text>}
          {rows.map((c) => (
            <CoverageRow
              key={c.key}
              c={c}
              today={data.today}
              onPress={() => onOpenCollection(c.collectionId)}
            />
          ))}
        </View>
      )}
      <Pressable
        onPress={() => setShowAll((v) => !v)}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.toggle,
          pressed && { backgroundColor: q.surface },
        ]}
      >
        <Text style={styles.toggleText}>
          {showAll ? 'Show less' : `All ${data.total} foundations`}
        </Text>
      </Pressable>

      {data.recommendations.length > 0 && (
        <View>
          <Text style={styles.label}>Suggested workouts</Text>
          {data.recommendations.map((w) => (
            <FoundationWorkoutRow
              key={w.workoutId}
              workout={w}
              disabled={actions.adding}
              onAdd={() => void actions.addToToday(w.exerciseIds)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function CoverageRow({
  c,
  today,
  onPress,
}: {
  c: Coverage;
  today: string;
  onPress: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const line = coverageLine(c, today);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${c.name}. ${line}`}
      accessibilityHint="Opens this collection's exercises"
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: q.surface },
      ]}
    >
      <SymbolView
        name={
          c.covered
            ? {
                ios: 'checkmark.circle.fill',
                android: 'check_circle',
                web: 'check_circle',
              }
            : {
                ios: 'circle',
                android: 'radio_button_unchecked',
                web: 'radio_button_unchecked',
              }
        }
        size={18}
        tintColor={c.covered ? q.strongAccent : q.secondary}
      />
      <View style={{ flex: 1, gap: space[1] }}>
        <Text style={styles.name} numberOfLines={1}>
          {c.name}
        </Text>
        <Text style={styles.meta}>{line}</Text>
      </View>
      <SymbolView
        name={{
          ios: 'chevron.right',
          android: 'chevron_right',
          web: 'chevron_right',
        }}
        size={14}
        tintColor={q.secondary}
      />
    </Pressable>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    section: { gap: space[2], marginTop: space[2] },
    rule: {
      height: stroke.divider,
      backgroundColor: q.divider,
      marginBottom: space[3],
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    sectionTitle: { ...type('section'), color: q.text },
    value: { ...type('title'), color: q.text, fontVariant: ['tabular-nums'] },
    label: {
      ...type('label'),
      color: q.secondary,
      marginTop: space[3],
      marginBottom: space[1],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.rowMinHeight,
      paddingVertical: space[2],
    },
    name: { ...type('title'), color: q.text, flexShrink: 1 },
    meta: { ...type('meta'), color: q.secondary },
    toggle: {
      minHeight: layout.hitTarget,
      justifyContent: 'center',
    },
    toggleText: { ...type('label'), color: q.strongAccent },
  });
