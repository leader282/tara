import { useEffect, useMemo } from "react";
import { StyleSheet, View, type DimensionValue } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { createRandom } from "@/components/motion/random";

const DEFAULT_EMOJIS = ["💗", "✨", "💞"] as const;

export type BurstSpread = "up" | "around";

type Particle = {
  key: string;
  emoji: string;
  x: number;
  y: number;
  rotate: number;
  size: number;
  delay: number;
  duration: number;
};

function createParticles(
  seed: number,
  emojis: readonly string[],
  count: number,
  spread: BurstSpread,
  distance: number
): Particle[] {
  const random = createRandom(seed);

  return Array.from({ length: count }, (_, index) => {
    const angle =
      spread === "up"
        ? -Math.PI / 2 + (random() - 0.5) * Math.PI * 0.95
        : (index / count) * Math.PI * 2 + random() * 0.5;
    const reach = distance * (0.55 + random() * 0.45);

    return {
      key: `${seed}-${index}`,
      emoji: emojis[index % emojis.length] ?? "✨",
      x: Math.cos(angle) * reach,
      y: Math.sin(angle) * reach,
      rotate: (random() - 0.5) * 70,
      size: 16 + Math.round(random() * 12),
      delay: Math.round(random() * 140),
      duration: 950 + Math.round(random() * 450),
    };
  });
}

function BurstParticle({ particle }: { particle: Particle }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(
      withDelay(
        particle.delay,
        withTiming(1, { duration: particle.duration, easing: Easing.out(Easing.cubic) })
      )
    );
  }, [particle.delay, particle.duration, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const value = progress.get();
    return {
      opacity: interpolate(value, [0, 0.08, 0.65, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: particle.x * value },
        // A touch of gravity so the burst settles instead of flying off forever.
        { translateY: particle.y * value + 28 * value * value },
        { scale: interpolate(value, [0, 0.2, 1], [0.3, 1.15, 0.8]) },
        { rotate: `${particle.rotate * value}deg` },
      ],
    };
  });

  return (
    <Animated.Text
      style={[
        styles.particle,
        {
          fontSize: particle.size,
          left: -particle.size,
          lineHeight: particle.size * 1.3,
          top: -particle.size * 0.65,
          width: particle.size * 2,
        },
        animatedStyle,
      ]}
    >
      {particle.emoji}
    </Animated.Text>
  );
}

type EmojiBurstProps = {
  /** Fires a new burst each time it changes. Zero shows nothing. */
  trigger: number;
  emojis?: readonly string[];
  count?: number;
  spread?: BurstSpread;
  distance?: number;
  originX?: DimensionValue;
  originY?: DimensionValue;
};

/** A one-off shower of emoji over its parent; the parent needs room around it, or no clipping. */
export function EmojiBurst({
  trigger,
  emojis = DEFAULT_EMOJIS,
  count = 12,
  spread = "up",
  distance = 130,
  originX = "50%",
  originY = "50%",
}: EmojiBurstProps) {
  const reduceMotion = useReducedMotion();
  const particles = useMemo(
    () => (trigger > 0 ? createParticles(trigger, emojis, count, spread, distance) : []),
    [count, distance, emojis, spread, trigger]
  );

  if (reduceMotion || particles.length === 0) {
    return null;
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.origin, { left: originX, top: originY }]}>
        {particles.map((particle) => (
          <BurstParticle key={particle.key} particle={particle} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  origin: {
    height: 0,
    position: "absolute",
    width: 0,
  },
  particle: {
    position: "absolute",
    textAlign: "center",
  },
});
