import { Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet } from '@/hooks/useQuiet';
import type { FoundationRecommendation } from '@/lib/foundations';
import { space, type } from '@/theme/quietJoy';

/** A recommended Foundation workout: its name, why, and Add - which puts its
 * exercises on Today like any other suggestion. The same row in Today's
 * suggestions and in Analytics, so there's one way to act on it. */
export function FoundationWorkoutRow({
  workout,
  disabled,
  onAdd,
}: {
  workout: FoundationRecommendation;
  disabled?: boolean;
  onAdd: () => void;
}) {
  const { q } = useQuiet();
  const count = `${workout.exerciseCount} ${workout.exerciseCount === 1 ? 'exercise' : 'exercises'}`;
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
      <View style={{ flex: 1, gap: space[1] }}>
        <Text style={[type('title'), { color: q.text }]}>{workout.name}</Text>
        <Text style={[type('meta'), { color: q.secondary }]}>
          {`Workout · ${count} · ${workout.reason}`}
        </Text>
      </View>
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
