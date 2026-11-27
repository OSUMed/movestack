import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

export interface Particle {
  id: string;
  angle: number;
  distance: number;
  size: number;
  color: string;
  round: boolean;
  delay: number;
}

/** A fresh, slightly different burst every time: same ritual, varied
 * delight. Call from an event handler, not during render. */
export function makeBurst(colors: string[], count = 16): Particle[] {
  const seed = Date.now().toString(36);
  return Array.from({ length: count }, (_, i) => ({
    id: `${seed}-${i}`,
    angle: (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.5,
    distance: 55 + Math.random() * 75,
    size: 5 + Math.random() * 5,
    color: colors[i % colors.length],
    round: Math.random() > 0.4,
    delay: Math.random() * 70,
  }));
}

/** A small theme-colored burst for milestones, centered on its parent. */
export function Burst({ particles }: { particles: Particle[] }) {
  return (
    <View pointerEvents="none" style={styles.origin}>
      {particles.map((p) => (
        <Piece key={p.id} {...p} />
      ))}
    </View>
  );
}

function Piece({ angle, distance, size, color, round, delay }: Particle) {
  const t = useSharedValue(0);

  useEffect(() => {
    t.value = withDelay(
      delay,
      withTiming(1, { duration: 760, easing: Easing.out(Easing.cubic) }),
    );
  }, [t, delay]);

  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * t.value,
    transform: [
      { translateX: Math.cos(angle) * distance * t.value },
      // A touch of gravity so pieces arc rather than fly straight.
      {
        translateY:
          Math.sin(angle) * distance * t.value + 28 * t.value * t.value,
      },
      { rotate: `${angle * 2 + t.value * 3}rad` },
      { scale: 1 - t.value * 0.4 },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: size,
          height: round ? size : size * 0.5,
          borderRadius: round ? size / 2 : 1,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  origin: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 0,
    height: 0,
  },
  piece: { position: 'absolute' },
});
