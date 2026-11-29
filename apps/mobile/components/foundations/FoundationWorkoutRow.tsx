import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { AttributePills } from '@/components/quiet/AttributePills';
import { useQuiet } from '@/hooks/useQuiet';
import { useWorkoutPreview } from '@/hooks/useWorkoutPreview';
import {
  foundationRefs,
  type FoundationCoverage,
  type FoundationRecommendation,
} from '@/lib/foundations';
import { space, type } from '@/theme/quietJoy';

/** A recommended Foundation workout: name, why, and the Foundations it
 * covers. Tap to preview it; Add puts its exercises on Today. The same row
 * in Today's suggestions and the Foundations screen. */
export function FoundationWorkoutRow({
  workout,
  coverage,
  disabled,
  onAdd,
}: {
  workout: FoundationRecommendation;
  coverage: readonly FoundationCoverage[];
  disabled?: boolean;
  onAdd: () => void;
}) {
  const { q } = useQuiet();
  const preview = useWorkoutPreview();
  const router = useRouter();
  const count = `${workout.exerciseCount} ${workout.exerciseCount === 1 ? 'exercise' : 'exercises'}`;
  const refs = foundationRefs(workout.collectionKeys, coverage);
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        paddingVertical: space[3],
        borderBottomWidth: 1,
        borderBottomColor: q.divider,
      }}
    >
      <Pressable
        onPress={() => preview.open(workout.workoutId)}
        accessibilityRole="button"
        accessibilityLabel={`${workout.name}. ${count}. ${workout.reason}`}
        accessibilityHint="Opens the workout"
        style={({ pressed }) => [
          { flex: 1, gap: space[1] },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Text style={[type('title'), { color: q.text }]}>{workout.name}</Text>
        <Text style={[type('meta'), { color: q.secondary }]}>
          {`Workout · ${count} · ${workout.reason}`}
        </Text>
        <AttributePills
          max={2}
          pills={refs.map((c) => ({ key: c.id, label: c.name }))}
          onPressPill={(id) => router.push(`/collections/${id}`)}
        />
      </Pressable>
      <QuietButton
        label="Add"
        variant="text"
        accessibilityLabel={`Add ${workout.name} to Today`}
        disabled={disabled}
        onPress={onAdd}
      />
    </View>
  );
}
