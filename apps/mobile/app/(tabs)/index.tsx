import { Image } from 'expo-image';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { HealthStatus } from '@/components/HealthStatus';
import { coastalNight } from '@/theme/coastalNight';

export default function TodayScreen() {
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <Image
        source={require('@/assets/images/coastal-night-sidebar.webp')}
        style={styles.artwork}
        contentFit="cover"
      />
      <Text style={styles.greeting}>Welcome back</Text>
      <Text style={styles.subtitle}>
        Today&apos;s practice plan is coming to mobile in Milestone 2 - for now,
        here&apos;s the native foundation finding its feet.
      </Text>
      <HealthStatus />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: coastalNight.colors.base },
  container: { alignItems: 'center', paddingBottom: 48 },
  artwork: { width: '100%', height: 220 },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: coastalNight.colors.structure,
    marginTop: 20,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#4b5a5c',
    textAlign: 'center',
    paddingHorizontal: 32,
    marginTop: 8,
    marginBottom: 20,
  },
});
