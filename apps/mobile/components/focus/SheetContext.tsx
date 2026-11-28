import { StyleSheet, Text, View } from 'react-native';
import { useQuietStyles } from '@/hooks/useQuiet';
import { useSessionTimer } from '@/hooks/useSessionTimer';
import { formatMs } from '@/lib/timer';
import { useFocusSessionStore } from '@/stores/focusSessionStore';
import { space, stroke, type, type QuietPalette } from '@/theme/quietJoy';

/** The session, still in view at the top of a reference sheet: which
 * exercise, where its timer stands, and that it is paused. */
export function SheetContext({ name }: { name: string }) {
  const styles = useQuietStyles(makeStyles);
  const activeId = useFocusSessionStore((s) => s.activeId);
  const active = useFocusSessionStore((s) => s.active);
  const timer = useSessionTimer(activeId);
  if (!active) return null;
  const time = formatMs(
    timer.mode === 'countdown' ? timer.remainingMs : timer.elapsedMs,
  );
  return (
    <View style={styles.band}>
      <Text style={styles.meta} numberOfLines={1}>
        {name} · {time}
        {timer.status === 'paused' ? ' · Timer paused' : ''}
      </Text>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    band: {
      paddingBottom: space[3],
      marginBottom: space[3],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    meta: { ...type('meta'), color: q.secondary },
  });
