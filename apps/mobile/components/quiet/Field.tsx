import { SymbolView } from 'expo-symbols';
import { forwardRef, useState, type ComponentRef } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
  type TextInputProps,
} from 'react-native';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import {
  component,
  layout,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

/** The design system's text field: label above, a 48dp surface field with a
 * hairline border that becomes the 2dp focus ring while editing. */
export const Field = forwardRef<
  ComponentRef<typeof TextInput>,
  TextInputProps & { label: string; hint?: string }
>(function Field({ label, hint, multiline, style, ...input }, ref) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        ref={ref}
        {...input}
        multiline={multiline}
        placeholderTextColor={q.muted}
        onFocus={(e) => {
          setFocused(true);
          input.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          input.onBlur?.(e);
        }}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          style,
        ]}
        accessibilityLabel={label}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
});

/** A bounded choice shown as its current value; tapping opens the choices. */
export function SelectField({
  label,
  value,
  onPress,
}: {
  label: string;
  value: string;
  onPress: (e: GestureResponderEvent) => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        style={({ pressed }) => [
          styles.input,
          styles.select,
          pressed && { opacity: 0.7 },
        ]}
      >
        <Text style={styles.value} numberOfLines={1}>
          {value}
        </Text>
        <SymbolView
          name={{
            ios: 'chevron.up.chevron.down',
            android: 'unfold_more',
            web: 'unfold_more',
          }}
          size={14}
          tintColor={q.secondary}
        />
      </Pressable>
    </View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    wrap: { gap: space[2] },
    label: { ...type('label'), color: q.text },
    hint: { ...type('meta'), color: q.secondary },
    input: {
      minHeight: component.field.height,
      borderRadius: radius.field,
      paddingHorizontal: component.field.paddingX,
      backgroundColor: q.surface,
      borderWidth: stroke.divider,
      borderColor: q.divider,
      ...type('body'),
      color: q.text,
    },
    multiline: {
      minHeight: 88,
      paddingTop: space[3],
      textAlignVertical: 'top',
    },
    focused: { borderWidth: stroke.focus, borderColor: q.focus },
    select: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: Math.max(component.field.height, layout.hitTarget),
    },
    value: { ...type('body'), color: q.text, flex: 1 },
  });
