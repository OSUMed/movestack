import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useHealth } from '@/hooks/useHealth';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { fade } from '@/theme/color';
import type { ThemeTokens } from '@/theme/tokens';

/** Shows whether the app can reach the NestJS API (GET /health) - native
 * counterpart to apps/web/src/components/HealthStatus/HealthStatus.tsx. */
export function HealthStatus() {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const { isPending, isError, failureCount, refetch, isFetching } = useHealth();

  if (isPending) {
    return (
      <View style={styles.row}>
        <ActivityIndicator color={colors.primary} />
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

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 24,
    },
    label: { color: c.mutedForeground, fontSize: 14, flexShrink: 1 },
    badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
    badgeOk: { backgroundColor: fade(c.primary, 70) },
    badgeTextOk: { color: c.foreground, fontWeight: '600' },
    badgeError: { backgroundColor: c.destructiveSurface },
    badgeTextError: { color: c.destructive, fontWeight: '600' },
    retry: { color: c.foreground, fontWeight: '600', marginLeft: 4 },
  });
