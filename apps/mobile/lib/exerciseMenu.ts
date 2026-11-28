import type { SymbolViewProps } from 'expo-symbols';
import type {
  ContextMenuGroups,
  ContextMenuItem,
} from '@/stores/contextMenuStore';

const icon = (ios: string, android: string) =>
  ({ ios, android, web: android }) as SymbolViewProps['name'];

/** One icon per action, so the same action looks the same in every menu. */
export const MENU_ICONS = {
  log: icon('checkmark.circle', 'check_circle'),
  today: icon('sun.max', 'wb_sunny'),
  removeToday: icon('sun.min', 'remove_circle_outline'),
  focus: icon('scope', 'center_focus_strong'),
  unfocus: icon('minus.circle', 'remove'),
  view: icon('doc.text', 'description'),
  edit: icon('pencil', 'edit'),
  collections: icon('folder', 'folder'),
  removeCollection: icon('folder.badge.minus', 'folder_off'),
  sleep: icon('moon', 'bedtime'),
  wake: icon('sunrise', 'wb_twilight'),
  spotlightOn: icon('star.fill', 'star'),
  spotlightOff: icon('star', 'star_border'),
  open: icon('arrow.up.right', 'open_in_new'),
  up: icon('arrow.up', 'arrow_upward'),
  down: icon('arrow.down', 'arrow_downward'),
  remove: icon('xmark.circle', 'cancel'),
  delete: icon('trash', 'delete'),
} as const;

export interface ExerciseMenuOptions {
  inFocus: boolean;
  sleeping?: boolean;
  onToggleFocus: () => void;
  onEdit: () => void;
  /** Where a tap doesn't already open the exercise (e.g. Today). */
  onView?: () => void;
  onCollections: () => void;
  /** "Just did it"; omitted where logging has its own control. */
  onLog?: () => void;
  logLabel?: string;
  /** Only when the exercise isn't on Today yet. */
  onAddToday?: () => void;
  onSleep?: () => void;
  /** A personal analytics visibility preference, independent of practice
   * and scheduling - omit to leave it out of the menu entirely. */
  spotlighted?: boolean;
  onToggleSpotlight?: () => void;
  /** Screen-specific actions (e.g. Remove from Today), in their own group. */
  extra?: ContextMenuItem[];
}

/**
 * The exercise menu, in fixed groups: practice first (what you most often
 * want), then management, then availability. Every exercise menu in the
 * app builds from this.
 */
export function exerciseMenuGroups(o: ExerciseMenuOptions): ContextMenuGroups {
  const practice: ContextMenuItem[] = [
    ...(o.onLog
      ? [
          {
            label: o.logLabel ?? 'Just did it',
            icon: MENU_ICONS.log,
            onPress: o.onLog,
          },
        ]
      : []),
    ...(o.onAddToday
      ? [
          {
            label: 'Add to Today',
            icon: MENU_ICONS.today,
            onPress: o.onAddToday,
          },
        ]
      : []),
    {
      label: o.inFocus ? 'Remove from Focus' : 'Add to Focus',
      icon: o.inFocus ? MENU_ICONS.unfocus : MENU_ICONS.focus,
      onPress: o.onToggleFocus,
    },
  ];
  const manage: ContextMenuItem[] = [
    ...(o.onView
      ? [{ label: 'View exercise', icon: MENU_ICONS.view, onPress: o.onView }]
      : []),
    { label: 'Edit exercise', icon: MENU_ICONS.edit, onPress: o.onEdit },
    {
      label: 'Manage collections',
      icon: MENU_ICONS.collections,
      onPress: o.onCollections,
    },
    ...(o.onToggleSpotlight
      ? [
          {
            label: o.spotlighted ? 'Remove from Spotlight' : 'Add to Spotlight',
            icon: o.spotlighted
              ? MENU_ICONS.spotlightOn
              : MENU_ICONS.spotlightOff,
            onPress: o.onToggleSpotlight,
          },
        ]
      : []),
  ];
  const availability: ContextMenuItem[] = o.onSleep
    ? [
        {
          label: o.sleeping ? 'Wake' : 'Sleep',
          icon: o.sleeping ? MENU_ICONS.wake : MENU_ICONS.sleep,
          onPress: o.onSleep,
        },
      ]
    : [];
  return [practice, manage, o.extra ?? [], availability].filter(
    (g) => g.length > 0,
  );
}

/** A picker's choices as one group, with the current one checked. */
export function choiceGroup<T extends string>(
  options: readonly { value: T; label: string }[],
  current: T | null | undefined,
  onPick: (value: T) => void,
): ContextMenuItem[] {
  return options.map((o) => ({
    label: o.label,
    checked: o.value === current,
    onPress: () => onPick(o.value),
  }));
}
