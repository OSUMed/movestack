import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useHealth } from '@/hooks/useHealth';
import { coastalNight } from '@/theme/coastalNight';

/** Shows whether the app can reach the NestJS API (GET /health) - native
 * counterpart to apps/web/src/components/HealthStatus/HealthStatus.tsx. */
export function HealthStatus() {
  const { isPending, isError, failureCount, refetch, isFetching } = useHealth();

  if (isPending) {
    return (
      <View style={styles.row}>
        <ActivityIndicator color={coastalNight.colors.primary} />
        <Text style={styles.label}>
          {failureCount === 0
            ? 'Connecting to API...'
            : 'API is waking up. The free tier can take up to a minute.'}
        </Text>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.row}>
        <View style={[styles.badge, styles.badgeError]}>
          <Text style={styles.badgeTextError}>API unreachable</Text>
        </View>
        <Pressable onPress={() => void refetch()} disabled={isFetching}>
          <Text style={styles.retry}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.badge, styles.badgeOk]}>
      <Text style={styles.badgeTextOk}>API connected</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: '#4b5a5c', fontSize: 14 },
  badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  badgeOk: { backgroundColor: 'rgba(143,215,198,0.25)' },
  badgeTextOk: { color: coastalNight.colors.structure, fontWeight: '600' },
  badgeError: { backgroundColor: 'rgba(247,168,150,0.3)' },
  badgeTextError: { color: '#8a3b2d', fontWeight: '600' },
  retry: {
    color: coastalNight.colors.structure,
    fontWeight: '600',
    marginLeft: 4,
  },
});
