import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SheetContext } from '@/components/focus/SheetContext';
import { QuietButton } from '@/components/quiet/Button';
import { useExercise } from '@/hooks/useExercises';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { boldRuns, parseMarkdown } from '@/lib/exerciseMedia';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

/** Instructions as a sheet over the session: description and coaching cues,
 * with simple Markdown (headings, lists, bold) rendered. */
export default function FocusInstructionsSheet() {
  const styles = useQuietStyles(makeStyles);
  const { gutter } = useQuiet();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: exercise } = useExercise(id);
  if (!exercise) return <View style={styles.sheet} />;

  const meta = [
    exercise.metadata.difficulty,
    exercise.metadata.movement_pattern,
    ...(exercise.metadata.equipment ?? []),
  ]
    .filter(Boolean)
    .map((t) => String(t).replace(/_/g, ' '));

  const section = (title: string, text: string | null) =>
    text?.trim() ? (
      <View style={styles.section}>
        <Text style={styles.heading}>{title}</Text>
        {parseMarkdown(text).map((block, i) => (
          <Text
            key={i}
            style={block.kind === 'heading' ? styles.subheading : styles.body}
          >
            {block.kind === 'bullet' ? '•  ' : ''}
            {boldRuns(block.text).map((run, j) => (
              <Text key={j} style={run.bold ? styles.bold : undefined}>
                {run.text}
              </Text>
            ))}
          </Text>
        ))}
      </View>
    ) : null;

  return (
    <ScrollView
      style={styles.sheet}
      contentContainerStyle={{ padding: gutter, paddingTop: space[6] }}
    >
      <SheetContext name={exercise.name} />
      <View style={styles.head}>
        <Text style={styles.title}>{exercise.name}</Text>
        <QuietButton
          label="Close"
          variant="text"
          onPress={() => router.back()}
        />
      </View>
      {meta.length > 0 && <Text style={styles.meta}>{meta.join(' · ')}</Text>}
      {section('Description', exercise.description)}
      {section('Coaching cues', exercise.notes)}
      <View style={styles.back}>
        <QuietButton label="Back to practice" onPress={() => router.back()} />
      </View>
    </ScrollView>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    sheet: { flex: 1, backgroundColor: q.elevated },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space[3],
    },
    title: { ...type('section'), color: q.text, flex: 1 },
    meta: {
      ...type('meta'),
      color: q.secondary,
      textTransform: 'capitalize',
      marginTop: space[1],
    },
    section: { marginTop: space[6], gap: space[2] },
    heading: { ...type('title'), color: q.text },
    subheading: { ...type('label'), color: q.text, marginTop: space[2] },
    body: { ...type('body'), fontSize: 16, lineHeight: 24, color: q.text },
    bold: { fontFamily: 'Inter_600SemiBold' },
    back: { marginTop: space[8] },
  });
