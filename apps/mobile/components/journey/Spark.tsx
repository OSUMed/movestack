import { StyleSheet } from 'react-native';
import Animated, {
  clamp,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { pointAt } from '@/lib/journeyGeometry';
import type { EnergyParticle } from '@/lib/journeyParticles';
import { Sparkle } from './destinations';

const TAU = Math.PI * 2;

/**
 * One piece of the traveler's quiet energy. It floats around the traveler,
 * twinkles as the journey advances (frozen to a still accent once settled),
 * may trail behind along the path, and on arrival is drawn into the
 * destination. Everything runs off shared values on the UI thread.
 */
export function Spark({
  particle,
  scale,
  progress,
  energy,
  moving,
  arrive,
  dest,
  color,
}: {
  particle: EnergyParticle;
  /** Pixels per SVG unit. */
  scale: number;
  progress: SharedValue<number>;
  energy: SharedValue<number>;
  moving: SharedValue<number>;
  arrive: SharedValue<number>;
  dest: { x: number; y: number };
  color: string;
}) {
  const { angle, radius, size, kind, hz, phase, lag, alpha } = particle;
  const box = Math.max(size, 2) * 3.6 * scale;

  const style = useAnimatedStyle(() => {
    const e = energy.get();
    const a = arrive.get();
    let x: number;
    let y: number;
    if (lag > 0) {
      // Behind the traveler, along the very path it just walked.
      const p = pointAt(Math.max(0, progress.get() - lag));
      x = p.x + Math.cos(angle) * 3;
      y = p.y + Math.sin(angle) * 3;
    } else {
      const here = pointAt(progress.get());
      const drift = angle + e * 0.9;
      x = here.x + Math.cos(drift) * radius;
      y = here.y + Math.sin(drift) * radius;
    }
    // On arrival, drawn into the destination.
    const pull = a * a;
    x += (dest.x - x) * pull;
    y += (dest.y - y) * pull;
    const twinkle = 0.55 + 0.45 * Math.sin(e * hz * TAU * 1.5 + phase);
    const present = lag > 0 ? moving.get() : clamp(e * 4, 0, 1);
    return {
      opacity: alpha * twinkle * present * (1 - a),
      transform: [
        { translateX: x * scale - box / 2 },
        { translateY: y * scale - box / 2 },
        { scale: 1 - 0.6 * a },
      ],
    };
  });

  const core = size * scale;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.box,
        { width: box, height: box, borderRadius: box / 2 },
        style,
      ]}
    >
      {kind === 'sparkle' ? (
        <Sparkle size={size * 2.6 * scale} color={color} />
      ) : (
        <>
          <Animated.View
            style={[
              styles.halo,
              {
                width: core * 3,
                height: core * 3,
                borderRadius: core * 1.5,
                backgroundColor: color,
              },
            ]}
          />
          <Animated.View
            style={{
              width: core,
              height: core,
              borderRadius: core / 2,
              backgroundColor: color,
            }}
          />
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: { position: 'absolute', opacity: 0.22 },
});
