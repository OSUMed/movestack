import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { QuietButton } from '@/components/quiet/Button';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  DEFAULT_SHORTCUTS,
  DESTINATIONS,
  MAX_SHORTCUTS,
} from '@/lib/navigation';
import { useNavStore } from '@/stores/navStore';
import {
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/** Settings > Bottom navigation: pick up to five tab bar shortcuts, in the
 * order tapped, or none. Every screen stays in the menu either way. */
export function NavigationSettings() {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const shortcuts = useNavStore((s) => s.shortcuts);
  const setShortcuts = useNavStore((s) => s.setShortcuts);

  return (
    <View style={styles.wrap}>
      <Text style={styles.note}>
        Choose up to five shortcuts, or turn them all off. Every screen is
        always available in the menu. Saved on this device.
      </Text>
      <Text style={styles.count} accessibilityLiveRegion="polite">
        {shortcuts.length} of {MAX_SHORTCUTS} selected
      </Text>
      {DESTINATIONS.map((d) => {
        const on = shortcuts.includes(d.id);
        const full = !on && shortcuts.length >= MAX_SHORTCUTS;
        const position = shortcuts.indexOf(d.id) + 1;
        return (
          <Pressable
            key={d.id}
            onPress={() => {
              haptics.tick();
              setShortcuts(
                on ? shortcuts.filter((x) => x !== d.id) : [...shortcuts, d.id],
              );
            }}
            disabled={full}
            accessibilityRole="checkbox"
            accessibilityLabel={
              on ? `${d.label}, shortcut ${position}` : d.label
            }
            accessibilityState={{ checked: on, disabled: full }}
            style={[styles.row, full && styles.off]}
          >
            <SymbolView name={d.icon} size={18} tintColor={q.secondary} />
            <Text style={styles.label}>{d.label}</Text>
            <View
              style={[
                styles.check,
                on && {
                  backgroundColor: q.strongAccent,
                  borderColor: q.strongAccent,
                },
              ]}
            >
              {on && (
                <Text style={[styles.position, { color: q.onAccent }]}>
                  {position}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
      <View style={styles.buttons}>
        <QuietButton
          label="Hide all"
          variant="text"
          onPress={() => setShortcuts([])}
        />
        <QuietButton
          label="Restore defaults"
          variant="text"
          onPress={() => setShortcuts([...DEFAULT_SHORTCUTS])}
        />
      </View>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    wrap: { gap: space[1] },
    note: { ...type('body'), fontSize: 13, lineHeight: 19, color: q.secondary },
    count: { ...type('meta'), color: q.secondary, marginVertical: space[2] },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      columnGap: space[3],
      minHeight: layout.hitTarget + space[1],
      borderBottomWidth: stroke.divider,
      borderBottomColor: q.divider,
    },
    off: { opacity: 0.45 },
    label: { ...type('label'), color: q.text, flex: 1 },
    check: {
      width: 24,
      height: 24,
      borderRadius: radius.small,
      borderWidth: stroke.control,
      borderColor: q.secondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    position: { ...type('meta'), fontFamily: 'Inter_600SemiBold' },
    buttons: { flexDirection: 'row', columnGap: space[4], marginTop: space[2] },
  });
