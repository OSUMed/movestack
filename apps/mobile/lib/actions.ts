import { openAnchoredMenu } from '@/components/quiet/ContextMenu';
import { useConfirmStore } from '@/stores/confirmStore';
import { choiceGroup } from './exerciseMenu';

/** A plain "are you sure?" - for a state change that's easy to undo by
 * just doing the opposite action, not something destructive. */
export function confirm(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
) {
  useConfirmStore
    .getState()
    .open({ title, message, confirmLabel, destructive: false, onConfirm });
}

/** A deliberate confirmation for something that can't be undone. */
export function confirmDestructive(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
) {
  useConfirmStore
    .getState()
    .open({ title, message, confirmLabel, destructive: true, onConfirm });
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
