import { ActionSheetIOS, Alert, Platform } from 'react-native';
import { haptics } from './haptics';

export interface MenuAction {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

/**
 * The contextual menu for a long-pressed item: the native iOS action sheet,
 * so it looks, sounds and reads like the rest of the system, with only the
 * actions that make sense for that item right now. One light haptic marks
 * the long press being recognised.
 */
export function showActions(title: string, actions: MenuAction[]) {
  if (actions.length === 0) return;
  haptics.engage();
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...actions.map((a) => a.label), 'Cancel'],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: actions
          .map((a, i) => (a.destructive ? i : -1))
          .filter((i) => i >= 0),
      },
      (index) => actions[index]?.onPress(),
    );
    return;
  }
  Alert.alert(title, undefined, [
    ...actions.map((a) => ({
      text: a.label,
      onPress: a.onPress,
      style: a.destructive ? ('destructive' as const) : ('default' as const),
    })),
    { text: 'Cancel', style: 'cancel' as const },
  ]);
}

/** A deliberate confirmation for something that can't be undone. */
export function confirmDestructive(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
) {
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}

/** A short list of choices in the native sheet, returning the chosen value. */
export function pickOne<T extends string>(
  title: string,
  options: readonly { value: T; label: string }[],
  current: T | null | undefined,
  onPick: (value: T) => void,
) {
  showActions(
    title,
    options.map((o) => ({
      label: o.value === current ? `${o.label}  ✓` : o.label,
      onPress: () => onPick(o.value),
    })),
  );
}
