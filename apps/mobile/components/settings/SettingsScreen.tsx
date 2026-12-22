import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, type ComponentRef } from 'react';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { HealthStatus } from '@/components/HealthStatus';
import { CelebrationStyles } from '@/components/settings/CelebrationStyles';
import { DaySettings } from '@/components/settings/DaySettings';
import { NavigationSettings } from '@/components/settings/NavigationSettings';
import { FoundationsSettings } from '@/components/settings/FoundationsSettings';
import { StarterLibrarySettings } from '@/components/settings/StarterLibrarySettings';
import { ThemeGallery } from '@/components/settings/ThemeGallery';
import { Segmented } from '@/components/quiet/Segmented';
import { usePlanScheduler } from '@/hooks/usePlanScheduler';
import { confirmDestructive } from '@/lib/actions';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { DEFAULT_API_URL, LOCAL_API_URL } from '@/lib/config';
import { START_DAY_HAPTIC_LEVELS } from '@/lib/startDayHaptics';
import { supabase } from '@/lib/supabaseClient';
import { useApiConfigStore } from '@/stores/apiConfigStore';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore, type ColorMode } from '@/stores/themeStore';
import { space, type QuietPalette } from '@/theme/quietJoy';

const PADDING = 20;
const PRIVACY_POLICY_URL = 'https://movestack-five.vercel.app/privacy';
const START_DAY_HAPTIC_OPTIONS = START_DAY_HAPTIC_LEVELS.map((level) => ({
  value: level,
  label: level,
  accessibilityLabel: `Start Day haptics, level ${level} of 5`,
}));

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
  // Where the sections that Today's menu can open start, for scrolling there.
  const sectionY = useRef<Record<string, number>>({});
  // A little room above the section label. Known gap: on the first visit
  // after launch the label still lands under the translucent header.
  function placeSection(name: string, layoutY: number) {
    const y = Math.max(0, layoutY - space[3]);
    sectionY.current[name] = y;
    if (section === name) scroll.current?.scrollTo({ y, animated: false });
  }
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const styles = useQuietStyles(makeStyles);
  const refresh = usePullRefresh('day', 'foundations', 'onboarding');
  const { q } = useQuiet();
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const chargeLevel = useThemeStore((s) => s.startDayHapticLevel);
  const setChargeLevel = useThemeStore((s) => s.setStartDayHapticLevel);
  const baseUrl = useApiConfigStore((s) => s.baseUrl);
  const setBaseUrl = useApiConfigStore((s) => s.setBaseUrl);
  const email = useAuthStore((s) => s.session?.user.email);
  const router = useRouter();
  const { clearSchedule, clearing } = usePlanScheduler();

  function clearFuture() {
    confirmDestructive(
      'Clear future schedule?',
      'Remove all Plan assignments from tomorrow onward. Today’s practice and completed history are preserved.',
      'Clear future schedule',
      () =>
        void clearSchedule({
          scope: 'future',
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
    );
  }

  return (
    <ScrollView
      refreshControl={
        <RefreshControl {...refresh} tintColor={q.strongAccent} />
      }
      ref={scroll}
      onContentSizeChange={() => {
        const y = section ? sectionY.current[section] : undefined;
        if (y !== undefined) scroll.current?.scrollTo({ y, animated: false });
      }}
      style={styles.screen}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic"
    >
      <Text style={styles.sectionLabel}>LEARN MOVEKEEP</Text>
      <View style={{ gap: space[3] }}>
        <Pressable
          onPress={() => router.push('/quick-tour?video=quick-tour')}
          accessibilityRole="button"
          style={styles.card}
        >
          <Text style={styles.cardTitle}>Quick tour</Text>
          <Text style={styles.cardSubtitle}>Explore the features (~1 min)</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push('/quick-tour?video=getting-started')}
          accessibilityRole="button"
          style={styles.card}
        >
          <Text style={styles.cardTitle}>Getting started</Text>
          <Text style={styles.cardSubtitle}>Learn the system (~1 min)</Text>
        </Pressable>
      </View>
      <View style={[{ gap: space[3] }, styles.spaced]}>
        <StarterLibrarySettings />
        <FoundationsSettings />
      </View>

      <Text
        onLayout={(e) => placeSection('appearance', e.nativeEvent.layout.y)}
        style={[styles.sectionLabel, styles.spaced]}
      >
        APPEARANCE
      </Text>
      <View style={styles.segmented}>
        {MODES.map((option) => {
          const active = option.value === mode;
          return (
            <Pressable
              key={option.value}
              onPress={() => setMode(option.value)}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: active }}
              style={[styles.segment, active && styles.segmentActive]}
            >
              <SymbolView
                name={option.icon}
                size={16}
                tintColor={active ? q.strongAccent : q.secondary}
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

      <Text style={[styles.sectionLabel, styles.spaced]}>DAY</Text>
      <DaySettings />

      <Text style={[styles.sectionLabel, styles.spaced]}>PLAN</Text>
      <Pressable
        onPress={clearFuture}
        disabled={clearing}
        accessibilityRole="button"
        accessibilityLabel="Clear future schedule"
        accessibilityHint="Preserves today’s practice and completed history."
        accessibilityState={{ disabled: clearing, busy: clearing }}
        style={[styles.card, styles.cardAction]}
      >
        <SymbolView
          name={{
            ios: 'calendar.badge.minus',
            android: 'event_busy',
            web: 'event_busy',
          }}
          tintColor={q.danger}
          size={22}
        />
        <View style={styles.cardActionText}>
          <Text style={[styles.cardTitle, { color: q.danger }]}>
            {clearing ? 'Clearing future schedule…' : 'Clear future schedule'}
          </Text>
          <Text style={styles.cardSubtitle}>
            Preserves today’s practice and completed history.
          </Text>
        </View>
        <SymbolView
          name={{
            ios: 'chevron.right',
            android: 'chevron_right',
            web: 'chevron_right',
          }}
          tintColor={q.secondary}
          size={14}
        />
      </Pressable>

      <Text style={[styles.sectionLabel, styles.spaced]}>PRACTICE</Text>
      <View style={styles.hapticSetting}>
        <Text style={styles.cardTitle}>Start Day haptics</Text>
        <Segmented
          options={START_DAY_HAPTIC_OPTIONS}
          value={chargeLevel}
          onChange={setChargeLevel}
        />
        <Text style={styles.cardSubtitle}>1 softest · 5 strongest</Text>
      </View>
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
        onLayout={(e) => placeSection('account', e.nativeEvent.layout.y)}
        style={[styles.sectionLabel, styles.spaced]}
      >
        ACCOUNT
      </Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{email}</Text>
        <Pressable
          onPress={() => void supabase.auth.signOut()}
          accessibilityRole="button"
          style={styles.signOutButton}
        >
          <Text style={styles.signOut}>Sign out</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="link"
        onPress={() =>
          void Linking.openURL(PRIVACY_POLICY_URL).catch(() =>
            Alert.alert(
              'Could not open the privacy policy',
              'Please try again.',
            ),
          )
        }
        style={[styles.card, styles.spaced, styles.cardAction]}
      >
        <Text style={[styles.cardTitle, styles.cardActionText]}>
          Privacy Policy
        </Text>
        <SymbolView
          name={{
            ios: 'chevron.right',
            android: 'chevron_right',
            web: 'chevron_right',
          }}
          tintColor={q.secondary}
          size={14}
        />
      </Pressable>

      {/* Development builds only: a TestFlight/App Store build always uses the
          production API, so testers can't point it at a localhost that a
          phone can't reach. */}
      {__DEV__ && (
        <>
          <Text style={[styles.sectionLabel, styles.spaced]}>
            API ENVIRONMENT
          </Text>
          <View style={styles.health}>
            <HealthStatus />
          </View>
          <Pressable
            style={[
              styles.card,
              baseUrl === DEFAULT_API_URL && styles.cardActive,
            ]}
            onPress={() => setBaseUrl(DEFAULT_API_URL)}
          >
            <Text style={styles.cardTitle}>Production</Text>
            <Text style={styles.cardSubtitle}>{DEFAULT_API_URL}</Text>
          </Pressable>
          <Pressable
            style={[
              styles.card,
              baseUrl === LOCAL_API_URL && styles.cardActive,
            ]}
            onPress={() => setBaseUrl(LOCAL_API_URL)}
          >
            <Text style={styles.cardTitle}>Local (iOS Simulator)</Text>
            <Text style={styles.cardSubtitle}>{LOCAL_API_URL}</Text>
          </Pressable>
          <Text style={styles.note}>
            A physical device can&apos;t reach &quot;localhost&quot; on your Mac
            - use the Mac&apos;s LAN IP instead. The API choice resets when the
            app restarts; your theme and sign-in are saved.
          </Text>
        </>
      )}
    </ScrollView>
  );
}

const makeStyles = (c: QuietPalette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { padding: PADDING, paddingBottom: 48 },
    hapticSetting: { gap: space[2], marginBottom: space[3] },
    health: { alignItems: 'flex-start', marginBottom: 12 },
    sectionLabel: {
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 0.5,
      color: c.secondary,
      marginBottom: 8,
    },
    spaced: { marginTop: 28 },
    segmented: {
      flexDirection: 'row',
      backgroundColor: c.surface,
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
      backgroundColor: c.accentSoft,
    },
    segmentLabel: { fontSize: 14, fontWeight: '500', color: c.secondary },
    segmentLabelActive: { color: c.strongAccent, fontWeight: '600' },
    card: {
      backgroundColor: c.elevated,
      borderRadius: 14,
      padding: 16,
      marginBottom: 12,
      borderWidth: 2,
      borderColor: c.divider,
    },
    cardAction: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    cardActionText: { flex: 1 },
    cardActive: { borderColor: c.strongAccent },
    cardTitle: { fontSize: 16, fontWeight: '600', color: c.text },
    cardSubtitle: { fontSize: 13, color: c.secondary, marginTop: 2 },
    signOutButton: {
      marginTop: 4,
      alignSelf: 'flex-start',
      minHeight: 44,
      justifyContent: 'center',
    },
    signOut: { fontSize: 16, fontWeight: '600', color: c.danger },
    celebrationNote: { marginTop: 10 },
    note: {
      fontSize: 13,
      lineHeight: 19,
      color: c.secondary,
      marginTop: 4,
    },
  });
