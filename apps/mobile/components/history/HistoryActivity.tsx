import { ActivityIndicator, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useQuiet } from '@/hooks/useQuiet';
import { radius, type } from '@/theme/quietJoy';

/** One quiet status for the whole history surface, never one per square. */
export function HistoryActivity({ saving }: { saving: boolean }) {
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const label = saving ? 'Saving…' : 'Loading…';
  return (
    <View
      pointerEvents="none"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        saving ? 'Saving practice' : 'Loading practice history'
      }
      accessibilityState={{ busy: true }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 12,
        borderRadius: radius.field,
        backgroundColor: q.background,
      }}
    >
      {!reduced && <ActivityIndicator size="small" color={q.strongAccent} />}
      <Text style={[type('meta'), { color: q.secondary }]}>{label}</Text>
    </View>
  );
}
