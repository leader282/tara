import { type PropsWithChildren, useEffect } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

type BreathingProps = PropsWithChildren<{
  active?: boolean;
  /** How far it swells at the top of each breath. */
  scaleTo?: number;
  durationMs?: number;
  style?: StyleProp<ViewStyle>;
}>;

/** A slow, looping swell for things that are waiting or listening. */
export function Breathing({
  active = true,
  scaleTo = 1.06,
  durationMs = 1600,
  style,
  children,
}: BreathingProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!active || reduceMotion) {
      cancelAnimation(progress);
      progress.set(withTiming(0, { duration: 200 }));
      return;
    }

    progress.set(
      withRepeat(withTiming(1, { duration: durationMs, easing: Easing.inOut(Easing.sin) }), -1, true)
    );
    return () => cancelAnimation(progress);
  }, [active, durationMs, progress, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => {
    const value = progress.get();
    return {
      opacity: 1 - 0.18 * value,
      transform: [{ scale: 1 + (scaleTo - 1) * value }],
    };
  });

  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}
