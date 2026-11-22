import { useCallback } from "react";
import {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

/** A short side-to-side shake for a "not quite" moment, like a wrong guess. */
export function useShake(distance = 8) {
  const offset = useSharedValue(0);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offset.get() }],
  }));

  const shake = useCallback(() => {
    offset.set(
      withSequence(
        withTiming(-distance, { duration: 45 }),
        withRepeat(withTiming(distance, { duration: 90 }), 3, true),
        withTiming(0, { duration: 45 })
      )
    );
  }, [distance, offset]);

  return { shakeStyle, shake };
}
