import { StyleSheet, Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { Stepper } from '@/components/quiet/Stepper';
import { useSetCollectionGoal } from '@/hooks/useCollections';
import { useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import { ATTRIBUTE_HINTS } from '@/lib/library';
import { toast } from '@/stores/toastStore';
import { space, type, type QuietPalette } from '@/theme/quietJoy';

/**
 * A collection's Priority and Weekly Target steppers and Sleep/Wake - the
 * same controls exercises use, shared by Edit · Collections and the
 * collection details. Each change saves at once.
 */
export function CollectionGoalControls({
  collection,
  hints,
}: {
  collection: {
    id: string;
    name: string;
    weeklyTarget?: number;
    priority?: number;
    sleeping?: boolean;
  };
  /** Show the one-line descriptions under each control (details screen). */
  hints?: boolean;
}) {
  const styles = useQuietStyles(makeStyles);
  const set = useSetCollectionGoal();
  const target = collection.weeklyTarget ?? 0;
  const priority = collection.priority ?? 3;
  const sleeping = !!collection.sleeping;
  const save = (patch: {
    weeklyTarget?: number;
    priority?: number;
    sleeping?: boolean;
  }) =>
    set.mutate(
      { id: collection.id, patch },
      { onError: () => toast(`Could not update ${collection.name}`) },
    );

  return (
    <View style={styles.wrap}>
      <View style={styles.controls}>
        <View style={styles.control}>
          <Text style={styles.label}>Priority</Text>
          <Stepper
            label={`Priority for ${collection.name}`}
            value={priority}
            min={0}
            max={5}
            onChange={(v) => save({ priority: v })}
          />
          {hints && <Text style={styles.hint}>{ATTRIBUTE_HINTS.priority}</Text>}
        </View>
        <View style={styles.control}>
          <Text style={styles.label}>Weekly target</Text>
          <Stepper
            label={`Weekly target for ${collection.name}`}
            value={target}
            min={0}
            max={7}
            onChange={(v) => save({ weeklyTarget: v })}
          />
          {hints && (
            <Text style={styles.hint}>
              {target > 0 ? ATTRIBUTE_HINTS.weeklyTarget : 'No weekly goal.'}
            </Text>
          )}
        </View>
        <QuietButton
          label={sleeping ? 'Wake' : 'Sleep'}
          variant="text"
          accessibilityLabel={`${sleeping ? 'Wake' : 'Sleep'} ${collection.name}`}
          onPress={() => {
            haptics.tick();
            save({ sleeping: !sleeping });
          }}
        />
      </View>
      {hints && sleeping && (
        <Text style={styles.hint}>{ATTRIBUTE_HINTS.sleep}</Text>
      )}
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    wrap: { gap: space[1] },
    controls: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-end',
      columnGap: space[4],
      rowGap: space[2],
    },
    control: { gap: space[1] },
    label: { ...type('meta'), color: q.secondary },
    hint: { ...type('meta'), color: q.secondary, maxWidth: 160 },
  });
