import { useRouter } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { openAnchoredMenu } from '@/components/quiet/ContextMenu';
import { MenuButton } from '@/components/quiet/MenuButton';
import { Motif, type MotifKind } from '@/components/quiet/Motif';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  component,
  layout,
  space,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/** "FRIDAY, NOVEMBER 27" from a YYYY-MM-DD behavioral date (or today). */
export function formatEyebrow(
  date: string | undefined,
  now = new Date(),
): string {
  const [y, m, d] = (date ?? '').split('-').map(Number);
  const day = y && m && d ? new Date(y, m - 1, d) : now;
  return day
    .toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    })
    .toUpperCase();
}

/**
 * The top of Today: date eyebrow, greeting, supporting line, and the motif
 * in the free space beside them. The motif is dropped at large text sizes
 * or narrow widths rather than crowding the words, and the settings button
 * floats at the date line without moving anything.
 */
export function DayHeader({
  date,
  title,
  subtitle,
  motif,
  onSettings,
  onRestart,
  showMenu,
}: {
  date: string | undefined;
  title: string;
  subtitle: string;
  motif: MotifKind;
  onSettings?: () => void;
  /** Omit to leave "Restart day" out of the menu entirely (e.g. the day
   * hasn't been started yet, so there's nothing to restart). */
  onRestart?: () => void;
  /** Show the menu button beside settings (Today). */
  showMenu?: boolean;
}) {
  const router = useRouter();
  const styles = useQuietStyles(makeStyles);
  const { q, gutter } = useQuiet();
  const { width, fontScale } = useWindowDimensions();
  const contentWidth = Math.min(width, layout.maxContentWidth) - gutter * 2;
  const showMotif = fontScale <= 1.15 && contentWidth >= 300;
  const reserve = showMotif ? component.motif.size + space[3] : 0;

  return (
    <View>
      <Text style={styles.eyebrow}>{formatEyebrow(date)}</Text>
      {showMenu && (
        <View style={styles.menu}>
          <MenuButton />
        </View>
      )}
      {onSettings && (
        <Pressable
          onPress={(e) =>
            void openAnchoredMenu(e.currentTarget, 'Account and settings', [
              [
                {
                  label: 'Settings',
                  icon: {
                    ios: 'gearshape',
                    android: 'settings',
                    web: 'settings',
                  } satisfies SymbolViewProps['name'],
                  onPress: onSettings,
                },
                {
                  label: 'Account',
                  icon: {
                    ios: 'person.crop.circle',
                    android: 'person',
                    web: 'person',
                  } satisfies SymbolViewProps['name'],
                  onPress: () =>
                    router.push({
                      pathname: '/settings',
                      params: { section: 'account' },
                    }),
                },
                {
                  label: 'Appearance and themes',
                  icon: {
                    ios: 'paintpalette',
                    android: 'palette',
                    web: 'palette',
                  } satisfies SymbolViewProps['name'],
                  onPress: () =>
                    router.push({
                      pathname: '/settings',
                      params: { section: 'appearance' },
                    }),
                },
              ],
              ...(onRestart
                ? [
                    [
                      {
                        label: 'Restart day',
                        icon: {
                          ios: 'arrow.counterclockwise',
                          android: 'refresh',
                          web: 'refresh',
                        } satisfies SymbolViewProps['name'],
                        onPress: onRestart,
                      },
                    ],
                  ]
                : []),
            ])
          }
          accessibilityRole="button"
          accessibilityLabel="Account and settings"
          style={styles.settings}
        >
          <SymbolView
            name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }}
            size={22}
            weight="regular"
            tintColor={q.secondary}
          />
        </Pressable>
      )}
      <View style={styles.greetingBlock}>
        <View style={{ paddingRight: reserve }}>
          <Text style={styles.greeting} accessibilityRole="header">
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {showMotif && (
          <View style={styles.motif}>
            <Motif kind={motif} color={q.motif} />
          </View>
        )}
      </View>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    eyebrow: {
      ...type('eyebrow'),
      color: q.secondary,
      paddingRight: layout.hitTarget * 2,
    },
    menu: {
      position: 'absolute',
      top: -(layout.hitTarget - 16) / 2,
      right: -11 + layout.hitTarget,
    },
    settings: {
      position: 'absolute',
      top: -(layout.hitTarget - 16) / 2,
      right: -11,
      borderRadius: 999,
      backgroundColor: q.surface,
      width: layout.hitTarget,
      height: layout.hitTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    greetingBlock: { marginTop: layout.dateToGreeting },
    greeting: { ...type('greeting'), color: q.text },
    subtitle: {
      ...type('body'),
      color: q.secondary,
      marginTop: layout.greetingToSubtitle,
    },
    // Trailing, in the lower part of the greeting region, outside the text.
    motif: { position: 'absolute', right: 0, bottom: 0 },
  });
