import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { HealthStatus } from '@/components/HealthStatus';
import { CelebrationStyles } from '@/components/settings/CelebrationStyles';
import { NavigationSettings } from '@/components/settings/NavigationSettings';
import { ThemeGallery } from '@/components/settings/ThemeGallery';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { DEFAULT_API_URL, LOCAL_API_URL } from '@/lib/config';
import { supabase } from '@/lib/supabaseClient';
import { useApiConfigStore } from '@/stores/apiConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore, type ColorMode } from '@/stores/themeStore';
import type { ThemeTokens } from '@/theme/tokens';

const PADDING = 20;

const MODES: {
  value: ColorMode;
  label: string;
  icon: SymbolViewProps['name'];
}[] = [
  {
    value: 'light',
    label: 'Light',
    icon: { ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' },
  },
  {
    value: 'dark',
    label: 'Dark',
    icon: { ios: 'moon.fill', android: 'dark_mode', web: 'dark_mode' },
  },
  {
    value: 'system',
    label: 'System',
    icon: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
  },
];

/** Settings, shared by the Settings screen and its optional tab shortcut. */
export function SettingsScreen() {
  const accountY = useRef(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const baseUrl = useApiConfigStore((s) => s.baseUrl);
  const setBaseUrl = useApiConfigStore((s) => s.setBaseUrl);
  const email = useAuthStore((s) => s.session?.user.email);
  const router = useRouter();

  return (
    <ScrollView
      ref={scroll}
      onContentSizeChange={() => {
        if (section === 'account')
          scroll.current?.scrollTo({ y: accountY.current, animated: false });
      }}
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text style={styles.sectionLabel}>APPEARANCE</Text>
      <View style={styles.segmented}>
        {MODES.map((option) => {
          const active = option.value === mode;
          return (
            <Pressable
              key={option.value}
              onPress={() => setMode(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <SymbolView
                name={option.icon}
                size={16}
                tintColor={active ? colors.foreground : colors.mutedForeground}
              />
              <Text
                style={[
                  styles.segmentLabel,
                  active && styles.segmentLabelActive,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.sectionLabel, styles.spaced]}>THEME</Text>
      <ThemeGallery horizontalPadding={PADDING} />

      <Text style={[styles.sectionLabel, styles.spaced]}>CELEBRATION</Text>
      <CelebrationStyles />
      <Text style={[styles.note, styles.celebrationNote]}>
        What falls when you start or end your day. Your real day is started and
        ended once; try the look in Practice, just below.
      </Text>

      <Text style={[styles.sectionLabel, styles.spaced]}>
        BOTTOM NAVIGATION
      </Text>
      <NavigationSettings />

      <Text style={[styles.sectionLabel, styles.spaced]}>PRACTICE</Text>
      <Pressable
        onPress={() => router.push('/practice')}
        accessibilityRole="button"
        style={styles.card}
      >
        <Text style={styles.cardTitle}>Practice your day</Text>
        <Text style={styles.cardSubtitle}>
          A copy of Today where you can start and end the day as often as you
          like, with your theme and celebration. Nothing is saved.
        </Text>
      </Pressable>

      <Text
        onLayout={(e) => {
          accountY.current = e.nativeEvent.layout.y;
          if (section === 'account')
            scroll.current?.scrollTo({
              y: e.nativeEvent.layout.y,
              animated: false,
            });
        }}
        style={[styles.sectionLabel, styles.spaced]}
      >
        ACCOUNT
      </Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{email}</Text>
        <Pressable
          onPress={() => void supabase.auth.signOut()}
          style={styles.signOutButton}
        >
          <Text style={styles.signOut}>Sign out</Text>
        </Pressable>
      </View>

      <Text style={[styles.sectionLabel, styles.spaced]}>API ENVIRONMENT</Text>
      <View style={styles.health}>
        <HealthStatus />
      </View>
      <Pressable
        style={[styles.card, baseUrl === DEFAULT_API_URL && styles.cardActive]}
        onPress={() => setBaseUrl(DEFAULT_API_URL)}
      >
        <Text style={styles.cardTitle}>Production</Text>
        <Text style={styles.cardSubtitle}>{DEFAULT_API_URL}</Text>
      </Pressable>
      <Pressable
        style={[styles.card, baseUrl === LOCAL_API_URL && styles.cardActive]}
        onPress={() => setBaseUrl(LOCAL_API_URL)}
      >
        <Text style={styles.cardTitle}>Local (iOS Simulator)</Text>
        <Text style={styles.cardSubtitle}>{LOCAL_API_URL}</Text>
      </Pressable>
      <Text style={styles.note}>
        A physical device can&apos;t reach &quot;localhost&quot; on your Mac -
        use the Mac&apos;s LAN IP instead. The API choice resets when the app
        restarts; your theme and sign-in are saved.
      </Text>
    </ScrollView>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: PADDING, paddingBottom: 48 },
    health: { alignItems: 'flex-start', marginBottom: 12 },
    sectionLabel: {
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.5,
      color: c.mutedForeground,
      marginBottom: 8,
    },
    spaced: { marginTop: 28 },
    segmented: {
      flexDirection: 'row',
      backgroundColor: c.muted,
      borderRadius: 12,
      padding: 4,
      gap: 4,
    },
    segment: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: 9,
    },
    segmentActive: {
      backgroundColor: c.card,
      shadowColor: '#000',
      shadowOpacity: 0.08,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
    },
    segmentLabel: { fontSize: 14, fontWeight: '500', color: c.mutedForeground },
    segmentLabelActive: { color: c.foreground, fontWeight: '600' },
    card: {
      backgroundColor: c.card,
      borderRadius: 14,
      padding: 16,
      marginBottom: 12,
      borderWidth: 2,
      borderColor: c.border,
    },
    cardActive: { borderColor: c.primary },
    cardTitle: { fontSize: 16, fontWeight: '600', color: c.foreground },
    cardSubtitle: { fontSize: 13, color: c.mutedForeground, marginTop: 2 },
    signOutButton: { marginTop: 12, alignSelf: 'flex-start' },
    signOut: { fontSize: 16, fontWeight: '600', color: c.destructive },
    celebrationNote: { marginTop: 10 },
    note: {
      fontSize: 13,
      lineHeight: 19,
      color: c.mutedForeground,
      marginTop: 4,
    },
  });
