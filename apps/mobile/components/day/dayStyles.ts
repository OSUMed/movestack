import { StyleSheet } from 'react-native';
import type { ThemeTokens } from '@/theme/tokens';

/** The look of the day screen. Today and Practice both use it, so Practice
 * is guaranteed to look like Today. */
export const makeDayStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background, overflow: 'hidden' },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 32,
    },
    list: { padding: 16, paddingBottom: 48 },
    header: { gap: 16, marginBottom: 16 },
    title: { fontSize: 26, fontWeight: '700', color: c.foreground },
    subtitle: {
      fontSize: 15,
      lineHeight: 21,
      color: c.mutedForeground,
      marginTop: 2,
    },
    toolbar: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
    progress: { flex: 1 },
    footer: { marginTop: 24 },
    reopen: { alignSelf: 'flex-start', paddingVertical: 6 },
    reopenText: { fontSize: 15, fontWeight: '600', color: c.mutedForeground },
    separator: { height: 10 },
    muted: { fontSize: 15, color: c.mutedForeground, textAlign: 'center' },
    error: { fontSize: 14, color: c.destructive },
    empty: {
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: c.input,
      borderRadius: 14,
      padding: 32,
    },
    emptyTitle: { fontSize: 17, fontWeight: '600', color: c.foreground },
  });
