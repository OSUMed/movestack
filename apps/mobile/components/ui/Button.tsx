import { Pressable, StyleSheet, Text } from 'react-native';
import { useThemedStyles } from '@/hooks/useTheme';
import type { ThemeTokens } from '@/theme/tokens';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost';
  disabled?: boolean;
}

/** Themed button, mirroring the web's primary / outline / ghost variants. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
}: ButtonProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text
        style={[styles.label, variant === 'primary' && styles.labelPrimary]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const makeStyles = (c: ThemeTokens) =>
  StyleSheet.create({
    base: {
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primary: { backgroundColor: c.primary },
    outline: { borderWidth: 1, borderColor: c.border, backgroundColor: c.card },
    ghost: {},
    dimmed: { opacity: 0.5 },
    label: { fontSize: 15, fontWeight: '600', color: c.foreground },
    labelPrimary: { color: c.primaryForeground },
  });
