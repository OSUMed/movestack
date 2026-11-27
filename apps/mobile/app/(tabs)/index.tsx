import { Image } from 'expo-image';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { HealthStatus } from '@/components/HealthStatus';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { getThemeArtwork } from '@/theme/registry';
import type { ThemeTokens } from '@/theme/tokens';

export default function TodayScreen() {
  const styles = useThemedStyles(makeStyles);
  const { theme } = useTheme();

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Image
        source={getThemeArtwork(theme.id)}
        style={styles.artwork}
        contentFit="cover"
        contentPosition="bottom"
        transition={200}
      />
      <Text style={styles.greeting}>Welcome back</Text>
      <Text style={styles.subtitle}>
        Today&apos;s practice plan is coming to mobile next - for now,
        here&apos;s the native foundation finding its feet.
      </Text>
      <HealthStatus />
    </ScrollView>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    scroll: { flex: 1, backgroundColor: c.background },
    container: { alignItems: 'center', paddingBottom: 48 },
    artwork: { width: '100%', height: 220 },
    greeting: {
      fontSize: 24,
      fontWeight: '700',
      color: c.foreground,
      marginTop: 20,
    },
    subtitle: {
      fontSize: 15,
      lineHeight: 22,
      color: c.mutedForeground,
      textAlign: 'center',
      paddingHorizontal: 32,
      marginTop: 8,
      marginBottom: 20,
    },
  });
