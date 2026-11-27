// TEMP(dev-rehearsal): a playground for tuning the day rituals by feel,
// reachable from Settings in development builds only. It never calls the
// API. Delete this file plus its two TEMP(dev-rehearsal) links in
// app/_layout.tsx and app/settings.tsx before release.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import {
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AwakeRow, DayGlow } from '@/components/day/Awakening';
import { Burst, makeBurst, type Particle } from '@/components/day/Burst';
import { DaySlider } from '@/components/day/DaySlider';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

const SAMPLE_ROWS = ['Shoulder CARs', 'Deadbugs', 'Split Squats with Slider'];
const FAKE_SAVE_MS = 600;
const RESET_AFTER_MS = 1800;

type Tone = 'morning' | 'evening';

export default function RitualPlayground() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const [tone, setTone] = useState<Tone>('morning');
  const [failSave, setFailSave] = useState(false);
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);
  const [burst, setBurst] = useState<Particle[] | null>(null);
  const [revealKey, setRevealKey] = useState(0);
  const awaken = useSharedValue(tone === 'morning' ? 0 : 1);

  // Each run starts from the tone's resting state: dormant for morning,
  // fully awake for evening (which winds down toward rest).
  useEffect(() => {
    awaken.set(withTiming(tone === 'morning' ? 0 : 1, { duration: 300 }));
  }, [tone, run, awaken]);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => {
      setDone(false);
      setBurst(null);
      setRun((n) => n + 1);
    }, RESET_AFTER_MS);
    return () => clearTimeout(timer);
  }, [done]);

  async function fakeSave() {
    await new Promise((resolve) => setTimeout(resolve, FAKE_SAVE_MS));
    if (failSave) throw new Error('Simulated failure');
    setDone(true);
    if (tone === 'morning') {
      setBurst(
        makeBurst([
          colors.primary,
          colors.achievement,
          colors.warm,
          colors.chart[1],
        ]),
      );
      setRevealKey((k) => k + 1);
    }
  }

  const title =
    tone === 'morning'
      ? done
        ? "Let's move."
        : 'Good morning'
      : done
        ? 'Done for today.'
        : 'Every little movement counts.';

  return (
    <View style={styles.screen}>
      <DayGlow awaken={awaken} />
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.controls}>
          <View style={styles.segmented}>
            {(['morning', 'evening'] as const).map((t) => (
              <Text
                key={t}
                onPress={() => {
                  setTone(t);
                  setDone(false);
                  setRun((n) => n + 1);
                }}
                style={[styles.segment, tone === t && styles.segmentActive]}
              >
                {t === 'morning' ? 'Morning' : 'Evening'}
              </Text>
            ))}
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Simulate failed save</Text>
            <Switch value={failSave} onValueChange={setFailSave} />
          </View>
          <Text style={styles.note}>
            Run {run + 1}. Resets itself after each success. Never touches your
            real day.
          </Text>
        </View>

        <Text style={styles.title}>{title}</Text>

        <View>
          <DaySlider
            key={`${tone}-${run}`}
            tone={tone}
            label={
              tone === 'morning'
                ? 'Slide to start your day'
                : 'Slide to end your day'
            }
            doneLabel={tone === 'morning' ? 'Day started' : 'Rest well'}
            fallbackLabel={tone === 'morning' ? 'Start my day' : 'End my day'}
            progress={awaken}
            onComplete={fakeSave}
          />
          {burst && <Burst particles={burst} />}
        </View>

        <View style={styles.rows}>
          {SAMPLE_ROWS.map((name, index) => (
            <AwakeRow
              key={`${name}-${revealKey}`}
              awaken={awaken}
              index={index}
              animateIn={revealKey > 0 && !reducedMotion}
            >
              <View
                style={[
                  styles.card,
                  index === 0 && done && tone === 'morning' && styles.highlight,
                ]}
              >
                <Text style={styles.cardTitle}>{name}</Text>
                <Text style={styles.cardNote}>Sample exercise</Text>
              </View>
            </AwakeRow>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background, overflow: 'hidden' },
    content: { padding: 20, gap: 18, paddingBottom: 48 },
    controls: {
      gap: 10,
      padding: 14,
      borderRadius: 14,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.input,
    },
    segmented: {
      flexDirection: 'row',
      backgroundColor: c.muted,
      borderRadius: 10,
      padding: 3,
    },
    segment: {
      flex: 1,
      textAlign: 'center',
      paddingVertical: 8,
      borderRadius: 8,
      overflow: 'hidden',
      fontSize: 14,
      fontWeight: '600',
      color: c.mutedForeground,
    },
    segmentActive: { backgroundColor: c.card, color: c.foreground },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    switchLabel: { fontSize: 15, color: c.foreground },
    note: { fontSize: 13, color: c.mutedForeground },
    title: { fontSize: 26, fontWeight: '700', color: c.foreground },
    rows: { gap: 10 },
    card: {
      backgroundColor: c.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      gap: 4,
    },
    highlight: { borderColor: c.primary, borderWidth: 2 },
    cardTitle: { fontSize: 17, fontWeight: '600', color: c.foreground },
    cardNote: { fontSize: 14, color: c.mutedForeground },
  });
