import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import type { useNativeGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import {
  ContextMenuTrigger,
  type ContextMenuGroups,
} from '@/components/quiet/ContextMenu';
import { useQuiet, useQuietStyles } from '@/hooks/useQuiet';
import { CARD_H } from '@/lib/planWorkspace';
import {
  radius,
  space,
  stroke,
  type,
  type QuietPalette,
} from '@/theme/quietJoy';
import {
  PlanGrip,
  entityIcons,
  usePlanDrag,
  type DragSource,
} from './PlanDrag';

export function PlanEntityRow({
  source,
  detail,
  menu,
  open,
  blocked,
  scrollGestures,
  accessibilityActions,
  onAccessibilityAction,
  disabled,
}: {
  source: DragSource;
  detail?: string;
  menu: () => ContextMenuGroups;
  open?: () => void;
  blocked: boolean[];
  scrollGestures: ReturnType<typeof useNativeGesture>[];
  accessibilityActions?: { name: string; label: string }[];
  onAccessibilityAction?: (action: string) => void;
  disabled?: boolean;
}) {
  const ref = useAnimatedRef<Animated.View>();
  const styles = useQuietStyles(makeStyles);
  const { q } = useQuiet();
  const drag = usePlanDrag();
  const board = source.kind !== 'browser';
  const lifted =
    drag.source?.kind === source.kind &&
    (source.kind === 'board' && drag.source.kind === 'board'
      ? source.item.id === drag.source.item.id
      : drag.source.target.targetId === source.target.targetId &&
        drag.source.target.targetType === source.target.targetType);

  return (
    <Animated.View
      ref={ref}
      collapsable={false}
      style={[
        styles.row,
        board && styles.card,
        // A scheduled collection is a time block to choose exercises in,
        // not a task to check off: an open, dashed outline sets it apart.
        board && source.target.targetType === 'collection' && styles.block,
        lifted && styles.lifted,
      ]}
    >
      <ContextMenuTrigger
        menuLabel={source.target.label}
        accessibilityLabel={source.target.label + (detail ? ', ' + detail : '')}
        accessibilityRole="button"
        onPress={open}
        menu={menu}
        disabled={disabled}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={(e) =>
          onAccessibilityAction?.(e.nativeEvent.actionName)
        }
        style={({ pressed }) => [
          styles.body,
          board && styles.cardBody,
          pressed && styles.pressed,
        ]}
      >
        <SymbolView
          name={entityIcons[source.target.targetType]}
          size={board ? 14 : 17}
          tintColor={q.strongAccent}
        />
        {board ? (
          <View style={styles.cardText}>
            <Text style={styles.cardName} numberOfLines={2}>
              {source.target.label}
            </Text>
            {!!detail && (
              <Text style={styles.detail} numberOfLines={1}>
                {detail}
              </Text>
            )}
          </View>
        ) : (
          <>
            <Text style={styles.name} numberOfLines={2}>
              {source.target.label}
            </Text>
            {!!detail && (
              <Text style={styles.detail} numberOfLines={1}>
                {detail}
              </Text>
            )}
          </>
        )}
      </ContextMenuTrigger>
      {!(source.kind === 'board' && source.item.missing) && (
        <PlanGrip
          source={source}
          row={ref}
          blocked={blocked}
          scrollGestures={scrollGestures}
          disabled={disabled}
        />
      )}
    </Animated.View>
  );
}

const makeStyles = (q: QuietPalette) =>
  StyleSheet.create({
    row: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: q.background,
      borderBottomWidth: stroke.divider,
      borderColor: q.divider,
    },
    card: {
      height: CARD_H,
      minHeight: CARD_H,
      borderWidth: stroke.divider,
      borderRadius: radius.field,
      backgroundColor: q.elevated,
    },
    block: {
      borderStyle: 'dashed',
      borderColor: q.strongAccent,
      backgroundColor: 'transparent',
    },
    lifted: { opacity: 0.24 },
    body: {
      flex: 1,
      minWidth: 0,
      gap: space[2],
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: space[2],
      paddingLeft: space[2],
      borderRadius: radius.field,
    },
    cardBody: { paddingVertical: space[1] },
    pressed: { backgroundColor: q.surface },
    name: { ...type('label'), color: q.text, flex: 1 },
    cardText: { flex: 1, minWidth: 0 },
    cardName: { ...type('label'), color: q.text },
    detail: { ...type('meta'), color: q.secondary, flexShrink: 1 },
  });
