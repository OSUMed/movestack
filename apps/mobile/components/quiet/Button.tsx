import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import {
  Pressable,
  StyleSheet,
  Text,
  type GestureResponderEvent,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  component,
  layout,
  motion,
  radius,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

type Variant = 'primary' | 'secondary' | 'text';

/** Quiet Joy buttons: primary (strongAccent), secondary (accentSoft) and a
 * plain text action. All at least 44dp to touch; the filled two are 48 high. */
export function QuietButton({
  label,
  onPress,
  variant = 'primary',
  /** Danger only for destructive actions, per the design system - swaps
   * the accent for the danger token on a filled button, or the label
   * color on a text one. */
  danger,
  disabled,
  accessibilityLabel,
  icon,
}: {
  label: string;
  /** The press event is passed on, so a button can anchor a menu. */
  onPress: (e: GestureResponderEvent) => void;
  variant?: Variant;
  danger?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  icon?: SymbolViewProps['name'];
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const reduced = useReducedMotion();
  const labelColor =
    variant === 'text'
      ? danger
        ? q.danger
        : q.strongAccent
      : variant === 'primary'
        ? q.onAccent
        : q.strongAccent;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      // Named by its label: with an icon, VoiceOver would otherwise read the
      // SF Symbol's name first ("add, Add exercises").
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.base,
        icon && { flexDirection: 'row', gap: 8 },
        variant !== 'text' && styles.filled,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'text' && styles.text,
        variant !== 'text' && danger && { backgroundColor: q.danger },
        disabled && variant !== 'text' && styles.disabled,
        pressed && !reduced && { transform: [{ scale: motion.pressScale }] },
      ]}
    >
      {icon && <SymbolView name={icon} size={18} tintColor={labelColor} />}
      <Text
        style={[type('button'), { color: disabled ? q.muted : labelColor }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    base: { alignItems: 'center', justifyContent: 'center' },
    filled: {
      minHeight: component.button.height,
      borderRadius: radius.field,
      paddingHorizontal: component.button.paddingX,
    },
    primary: { backgroundColor: q.strongAccent },
    secondary: { backgroundColor: q.accentSoft },
    text: { minHeight: layout.hitTarget, justifyContent: 'center' },
    disabled: { backgroundColor: q.surface },
  });
