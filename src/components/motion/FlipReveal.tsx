import { type ReactNode, useEffect, useRef } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const FLIP_DURATION_MS = 560;

type FlipRevealProps = {
  revealed: boolean;
  /** Shown until `revealed` turns true. */
  front: ReactNode;
  back: ReactNode;
  delay?: number;
  /** Runs once the card has turned over, after `revealed` changes while mounted. */
  onRevealed?: () => void;
  style?: StyleProp<ViewStyle>;
};

function hiddenFaceProps(hidden: boolean) {
  return {
    accessibilityElementsHidden: hidden,
    importantForAccessibility: hidden ? ("no-hide-descendants" as const) : ("auto" as const),
    pointerEvents: hidden ? ("none" as const) : ("auto" as const),
  };
}

// The side that's showing sets the size; the other one is laid over it while it turns away.
export function FlipReveal({ revealed, front, back, delay = 0, onRevealed, style }: FlipRevealProps) {
  const progress = useSharedValue(revealed ? 1 : 0);
  const shownRevealedRef = useRef(revealed);

  useEffect(() => {
    if (shownRevealedRef.current === revealed) {
      return;
    }
    shownRevealedRef.current = revealed;

    progress.set(
      withDelay(
        delay,
        withTiming(
          revealed ? 1 : 0,
          { duration: FLIP_DURATION_MS, easing: Easing.inOut(Easing.cubic) },
          (finished) => {
            if (finished && revealed && onRevealed) {
              scheduleOnRN(onRevealed);
            }
          }
        )
      )
    );
  }, [delay, onRevealed, progress, revealed]);

  const frontStyle = useAnimatedStyle(() => {
    const value = progress.get();
    return {
      opacity: value < 0.5 ? 1 : 0,
      transform: [{ perspective: 900 }, { rotateY: `${value * 180}deg` }],
    };
  });

  const backStyle = useAnimatedStyle(() => {
    const value = progress.get();
    return {
      opacity: value >= 0.5 ? 1 : 0,
      transform: [{ perspective: 900 }, { rotateY: `${(value - 1) * 180}deg` }],
    };
  });

  return (
    <View style={style}>
      <Animated.View
        key="front"
        style={[styles.face, revealed ? StyleSheet.absoluteFill : null, frontStyle]}
        {...hiddenFaceProps(revealed)}
      >
        {front}
      </Animated.View>
      <Animated.View
        key="back"
        style={[styles.face, revealed ? null : StyleSheet.absoluteFill, backStyle]}
        {...hiddenFaceProps(!revealed)}
      >
        {back}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: {
    backfaceVisibility: "hidden",
  },
});
