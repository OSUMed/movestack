import { SymbolView } from 'expo-symbols';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { haptics } from '@/lib/haptics';
import {
  MENU_GROUP_GAP,
  MENU_ITEM_HEIGHT,
  MENU_PADDING,
  menuHeight,
  placeMenu,
  type Rect,
} from '@/lib/menuPlacement';
import {
  useContextMenuStore,
  type ContextMenu,
  type ContextMenuGroups,
} from '@/stores/contextMenuStore';
import {
  motion,
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';

export type {
  ContextMenuGroups,
  ContextMenuItem,
} from '@/stores/contextMenuStore';

/** Anything that can report where it is on screen: a host view ref, or the
 * `currentTarget` of a press event. */
interface Measurable {
  measureInWindow: (
    cb: (x: number, y: number, width: number, height: number) => void,
  ) => void;
}

/** The host view a menu measures and lifts. */
export type MenuAnchor = ComponentRef<typeof View>;

const LIFT_SCALE = 1.03;
/** The lifted row's surface reaches a little past its content. */
const LIFT_PAD = space[2];
const SPRING = motion.springFallback;
const SCRIM = 'rgba(0, 0, 0, 0.32)';
const SCRIM_LIGHT = 'rgba(0, 0, 0, 0.08)';

function measure(target: Measurable | null | undefined): Promise<Rect | null> {
  return new Promise((resolve) => {
    if (!target?.measureInWindow) return resolve(null);
    target.measureInWindow((x, y, width, height) =>
      resolve(width || height ? { x, y, width, height } : null),
    );
  });
}

/**
 * A menu anchored to the control that opened it, for short choices
 * (filter, sort, a select field). Pass the press event's currentTarget.
 */
export async function openAnchoredMenu(
  target: unknown,
  label: string,
  groups: ContextMenuGroups,
) {
  const anchor = await measure(target as Measurable);
  if (!anchor) return;
  haptics.tick();
  useContextMenuStore.getState().open({ anchor, groups, label });
}

/**
 * Long-press menus for anything other than a single Pressable: pass a ref
 * attached to the view that should lift, and call `open` from its long
 * press.
 * `hidden` is true while that view's lifted copy is showing.
 */
export function useContextMenu(ref: RefObject<MenuAnchor | null>) {
  const { q } = useQuiet();
  const [openId, setOpenId] = useState<number | null>(null);
  const hidden = useContextMenuStore(
    (s) => openId !== null && s.menu?.id === openId,
  );

  async function open(
    label: string,
    groups: ContextMenuGroups,
    preview?: ContextMenu['preview'],
  ) {
    if (groups.every((g) => g.length === 0)) return;
    const anchor = await measure(ref.current);
    if (!anchor) return;
    haptics.tick();
    setOpenId(
      useContextMenuStore.getState().open({
        anchor,
        groups,
        label,
        preview: preview && { ...preview, background: q.background },
      }),
    );
  }

  return { open, hidden };
}

type TriggerProps = Omit<
  PressableProps,
  'onLongPress' | 'style' | 'children'
> & {
  /** Spoken when the menu opens; usually the item's name. */
  menuLabel: string;
  /** Turns off only the menu; taps still work (e.g. in Select mode). */
  menuDisabled?: boolean;
  /** Built on demand, so it always reflects current state. */
  menu: () => ContextMenuGroups;
  style?:
    | StyleProp<ViewStyle>
    | ((s: PressableStateCallbackType) => StyleProp<ViewStyle>);
  children: ReactNode | ((s: PressableStateCallbackType) => ReactNode);
};

const RESTING = {
  pressed: false,
  hovered: false,
} as PressableStateCallbackType;

/**
 * A row that opens a context menu on long press: a selection haptic, the
 * row lifts above the dimmed screen and the menu appears beside it. Tap
 * behaves as before. VoiceOver users get the menu as a named action.
 */
export function ContextMenuTrigger({
  menuLabel,
  menu,
  style,
  children,
  disabled,
  menuDisabled,
  accessibilityActions,
  onAccessibilityAction,
  ...rest
}: TriggerProps) {
  const ref = useRef<MenuAnchor>(null);
  const { open, hidden } = useContextMenu(ref);
  const off = disabled || menuDisabled;
  const resolve = <T,>(v: T | ((s: PressableStateCallbackType) => T)) =>
    typeof v === 'function'
      ? (v as (s: PressableStateCallbackType) => T)(RESTING)
      : v;
  const show = () =>
    void open(menuLabel, menu(), {
      content: resolve(children),
      style: resolve(style),
    });

  return (
    <Pressable
      ref={ref}
      {...rest}
      disabled={disabled}
      onLongPress={off ? undefined : show}
      delayLongPress={450}
      accessibilityActions={[
        ...(accessibilityActions ?? []),
        ...(off ? [] : [{ name: 'longpress', label: 'More actions' }]),
      ]}
      onAccessibilityAction={(e: AccessibilityActionEvent) => {
        if (e.nativeEvent.actionName === 'longpress') show();
        else onAccessibilityAction?.(e);
      }}
      style={(s) => [
        typeof style === 'function' ? style(s) : style,
        hidden && styles.hidden,
      ]}
    >
      {children}
    </Pressable>
  );
}

/**
 * Renders the one open menu. At the root it uses a transparent Modal, so it
 * sits above headers and the tab bar. A native modal screen (the exercise
 * editor, quick add) can't have an RN Modal presented over it, so such a
 * screen mounts its own `<ContextMenuHost inline />`, which takes over
 * while it is mounted.
 */
export function ContextMenuHost({ inline = false }: { inline?: boolean }) {
  const id = useId();
  const active = useContextMenuStore((s) =>
    inline
      ? s.inlineHosts[s.inlineHosts.length - 1] === id
      : s.inlineHosts.length === 0,
  );
  const menu = useContextMenuStore((s) => (active ? s.menu : null));
  const after = useRef<(() => void) | null>(null);
  const frame = useRef<MenuAnchor>(null);
  const [origin, setOrigin] = useState<{
    key: number;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (!inline) return;
    const { registerHost, unregisterHost } = useContextMenuStore.getState();
    registerHost(id);
    return () => unregisterHost(id);
  }, [inline, id]);

  // Anchors are in window coordinates; an inline host draws in its own.
  useEffect(() => {
    if (!inline || !menu) return;
    const key = menu.id;
    void measure(frame.current).then((r) =>
      setOrigin({ key, x: r?.x ?? 0, y: r?.y ?? 0 }),
    );
  }, [inline, menu]);

  // A chosen action runs after the menu is gone, so one that presents a
  // screen never collides with the menu's own dismissal.
  const runAfter = () => {
    const run = after.current;
    after.current = null;
    run?.();
  };
  function finish() {
    const s = useContextMenuStore.getState();
    after.current = s.pending;
    s.clear();
    if (inline) runAfter();
    // iOS reports the Modal's dismissal (onDismiss); otherwise a tick later.
    else setTimeout(runAfter, Platform.OS === 'ios' ? 500 : 0);
  }

  if (inline) {
    return (
      <View ref={frame} style={styles.inline} pointerEvents="box-none">
        {menu && origin?.key === menu.id && (
          <MenuLayer
            key={menu.id}
            menu={menu}
            origin={origin}
            onGone={finish}
          />
        )}
      </View>
    );
  }
  return (
    <Modal
      visible={!!menu}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={() => useContextMenuStore.getState().close()}
      onDismiss={runAfter}
    >
      {menu && (
        <MenuLayer
          key={menu.id}
          menu={menu}
          origin={{ x: 0, y: 0 }}
          onGone={finish}
        />
      )}
    </Modal>
  );
}

function MenuLayer({
  menu,
  origin,
  onGone,
}: {
  menu: ContextMenu;
  /** Where this layer sits in the window. */
  origin: { x: number; y: number };
  onGone: () => void;
}) {
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const closing = useContextMenuStore((s) => s.closing);
  const close = useContextMenuStore((s) => s.close);
  const reduced = useReducedMotion();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);

  const height = menuHeight(menu.groups.map((g) => g.length));
  const place = placeMenu(menu.anchor, height, screen, {
    top: Math.max(insets.top, origin.y),
    bottom: insets.bottom,
  });
  const lift = place.rowShift;

  useEffect(() => {
    progress.set(
      reduced
        ? withTiming(1, { duration: motion.reducedFade })
        : withSpring(1, SPRING),
    );
    AccessibilityInfo.announceForAccessibility(`${menu.label} actions`);
  }, [progress, reduced, menu.label]);

  useEffect(() => {
    if (!closing) return;
    const ms = reduced ? motion.reducedFade : motion.fade;
    progress.set(withTiming(0, { duration: ms }));
    const t = setTimeout(onGone, ms + 10);
    return () => clearTimeout(t);
  }, [closing, reduced, progress, onGone]);

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.get()),
  }));
  const previewStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return reduced
      ? { transform: [{ translateY: lift }] }
      : {
          shadowOpacity: interpolate(p, [0, 1], [0, 0.16]),
          transform: [
            { translateY: lift * p },
            { scale: interpolate(p, [0, 1], [1, LIFT_SCALE]) },
          ],
        };
  });
  const menuStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: Math.min(1, p),
      transform: reduced ? [] : [{ scale: interpolate(p, [0, 1], [0.92, 1]) }],
    };
  });

  return (
    <View style={styles.fill} accessibilityViewIsModal>
      <Animated.View
        style={[
          styles.fill,
          { backgroundColor: menu.preview ? SCRIM : SCRIM_LIGHT },
          scrimStyle,
        ]}
      >
        <Pressable
          style={styles.fill}
          onPress={() => close()}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
        />
      </Animated.View>

      {menu.preview && (
        <Animated.View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[
            styles.lift,
            {
              left: menu.anchor.x - LIFT_PAD - origin.x,
              top: menu.anchor.y - origin.y,
              width: menu.anchor.width + LIFT_PAD * 2,
              height: menu.anchor.height,
              backgroundColor: menu.preview.background ?? q.background,
            },
            previewStyle,
          ]}
        >
          <View
            style={[
              menu.preview.style,
              {
                width: menu.anchor.width,
                height: menu.anchor.height,
                flex: undefined,
                margin: 0,
              },
            ]}
          >
            {menu.preview.content}
          </View>
        </Animated.View>
      )}

      <Animated.View
        style={[
          styles.menu,
          {
            left: place.x - origin.x,
            top: place.y - origin.y,
            width: place.width,
            transformOrigin:
              place.placement === 'below' ? 'top left' : 'bottom left',
          },
          menuStyle,
        ]}
        accessibilityRole="menu"
        accessibilityLabel={`${menu.label} actions`}
      >
        {menu.groups.map((group, gi) => (
          <View key={gi}>
            {gi > 0 && (
              <View style={styles.separator}>
                <View style={styles.hairline} />
              </View>
            )}
            {group.map((item) => {
              const tint = item.destructive ? q.danger : q.text;
              return (
                <Pressable
                  key={item.label}
                  onPress={() => close(item.onPress)}
                  accessibilityRole="menuitem"
                  accessibilityState={
                    item.checked !== undefined
                      ? { checked: item.checked }
                      : undefined
                  }
                  accessibilityLabel={item.label}
                  style={({ pressed }) => [
                    styles.item,
                    pressed && { backgroundColor: q.surface },
                  ]}
                >
                  {item.icon ? (
                    <SymbolView
                      name={item.icon}
                      size={17}
                      tintColor={item.destructive ? q.danger : q.secondary}
                      style={styles.icon}
                    />
                  ) : null}
                  <Text
                    style={[styles.label, { color: tint }]}
                    numberOfLines={1}
                  >
                    {item.label}
                  </Text>
                  {item.checked && (
                    <SymbolView
                      name={{
                        ios: 'checkmark',
                        android: 'check',
                        web: 'check',
                      }}
                      size={14}
                      weight="semibold"
                      tintColor={q.strongAccent}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  inline: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
});

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
    lift: {
      position: 'absolute',
      paddingHorizontal: LIFT_PAD,
      borderRadius: radius.field,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 18,
      shadowOpacity: 0,
      elevation: 6,
    },
    menu: {
      position: 'absolute',
      paddingVertical: MENU_PADDING,
      borderRadius: radius.panel,
      backgroundColor: q.elevated,
      borderWidth: stroke.divider,
      borderColor: q.divider,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowRadius: 24,
      shadowOpacity: 0.14,
      elevation: 8,
    },
    item: {
      height: MENU_ITEM_HEIGHT,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: space[4],
      columnGap: space[3],
    },
    icon: { width: 20, height: 20 },
    label: { ...type('body'), flex: 1 },
    separator: { height: MENU_GROUP_GAP, justifyContent: 'center' },
    hairline: { height: stroke.divider, backgroundColor: q.divider },
  });
