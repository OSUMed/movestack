import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_API_URL, LOCAL_API_URL } from '@/lib/config';
import { supabase } from '@/lib/supabaseClient';
import { useApiConfigStore } from '@/stores/apiConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { coastalNight } from '@/theme/coastalNight';

export default function SettingsScreen() {
  const baseUrl = useApiConfigStore((s) => s.baseUrl);
  const setBaseUrl = useApiConfigStore((s) => s.setBaseUrl);
  const email = useAuthStore((s) => s.session?.user.email);

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>ACCOUNT</Text>
      <Text style={styles.currentUrl}>{email}</Text>
      <Pressable
        style={styles.option}
        onPress={() => void supabase.auth.signOut()}
      >
        <Text style={styles.signOut}>Sign out</Text>
      </Pressable>

      <Text style={[styles.sectionLabel, { marginTop: 20 }]}>
        API ENVIRONMENT
      </Text>
      <Text style={styles.currentUrl}>{baseUrl}</Text>

      <Pressable
        style={[
          styles.option,
          baseUrl === DEFAULT_API_URL && styles.optionActive,
        ]}
        onPress={() => setBaseUrl(DEFAULT_API_URL)}
      >
        <Text style={styles.optionTitle}>Production</Text>
        <Text style={styles.optionSubtitle}>{DEFAULT_API_URL}</Text>
      </Pressable>

      <Pressable
        style={[
          styles.option,
          baseUrl === LOCAL_API_URL && styles.optionActive,
        ]}
        onPress={() => setBaseUrl(LOCAL_API_URL)}
      >
        <Text style={styles.optionTitle}>Local (iOS Simulator)</Text>
        <Text style={styles.optionSubtitle}>{LOCAL_API_URL}</Text>
      </Pressable>

      <Text style={styles.note}>
        A physical device can&apos;t reach &quot;localhost&quot; on your Mac -
        use the Mac&apos;s LAN IP instead. This choice isn&apos;t saved yet; it
        resets when the app restarts. Your sign-in is saved.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: coastalNight.colors.base,
    padding: 20,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    color: '#4b5a5c',
    marginBottom: 4,
  },
  currentUrl: {
    fontSize: 14,
    color: coastalNight.colors.structure,
    marginBottom: 20,
  },
  option: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionActive: {
    borderColor: coastalNight.colors.primary,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: coastalNight.colors.structure,
  },
  optionSubtitle: {
    fontSize: 13,
    color: '#4b5a5c',
    marginTop: 2,
  },
  signOut: { fontSize: 16, fontWeight: '600', color: '#8a3b2d' },
  note: {
    fontSize: 13,
    lineHeight: 19,
    color: '#4b5a5c',
    marginTop: 12,
  },
});
