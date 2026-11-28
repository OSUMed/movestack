import { Alert } from 'react-native';
import { openAnchoredMenu } from '@/components/quiet/ContextMenu';
import { choiceGroup } from './exerciseMenu';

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

/** A short list of choices in a menu anchored to the control that opened
 * it (pass the press event's currentTarget), with the current one checked. */
export function pickOne<T extends string>(
  target: unknown,
  title: string,
  options: readonly { value: T; label: string }[],
  current: T | null | undefined,
  onPick: (value: T) => void,
) {
  void openAnchoredMenu(target, title, [choiceGroup(options, current, onPick)]);
}
