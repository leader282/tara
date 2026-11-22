import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { DOODLE_GRID_SIZE } from "@/features/games/constants";
import { doodlePathLength, doodlePointsToPath } from "@/features/games/logic";
import type { DoodleStroke } from "@/features/games/types";
import { colors, radii } from "@/theme/tokens";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Dots still take a moment to appear, so a drawing made of taps doesn't flash in all at once.
const MIN_STROKE_SHARE = 40;

type TimedStroke = {
  stroke: DoodleStroke;
  path: string;
  length: number;
  start: number;
  end: number;
};

function timeStrokes(strokes: readonly DoodleStroke[]): { timed: TimedStroke[]; totalLength: number } {
  const lengths = strokes.map((stroke) => doodlePathLength(stroke.p));
  const shares = lengths.map((length) => Math.max(length, MIN_STROKE_SHARE));
  const total = shares.reduce((sum, share) => sum + share, 0) || 1;
  let elapsed = 0;

  const timed = strokes.map((stroke, index) => {
    const start = elapsed / total;
    elapsed += shares[index];
    return { stroke, path: doodlePointsToPath(stroke.p), length: lengths[index], start, end: elapsed / total };
  });

  return { timed, totalLength: total };
}

function ReplayStroke({ item, progress }: { item: TimedStroke; progress: SharedValue<number> }) {
  const { length, start, end } = item;

  const animatedProps = useAnimatedProps(() => {
    const local = Math.min(Math.max((progress.get() - start) / Math.max(end - start, 0.0001), 0), 1);
    return {
      opacity: local > 0 ? 1 : 0,
      strokeDashoffset: length > 0 ? length * (1 - local) : 0,
    };
  });

  return (
    <AnimatedPath
      animatedProps={animatedProps}
      d={item.path}
      fill="none"
      stroke={item.stroke.c}
      strokeDasharray={length > 0 ? [length, length] : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={item.stroke.w}
    />
  );
}

type DoodleReplayProps = {
  strokes: readonly DoodleStroke[];
  /** Change it to draw the doodle again from the start. */
  playKey?: number;
  accessibilityLabel?: string;
};

/** Redraws a doodle stroke by stroke, the way it was drawn. */
export function DoodleReplay({ strokes, playKey = 0, accessibilityLabel = "Doodle" }: DoodleReplayProps) {
  const reduceMotion = useReducedMotion();
  const { timed, totalLength } = useMemo(() => timeStrokes(strokes), [strokes]);
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  const durationMs = Math.min(Math.max(totalLength * 1.4, 1400), 6000);

  useEffect(() => {
    if (reduceMotion) {
      progress.set(1);
      return;
    }

    progress.set(0);
    progress.set(withTiming(1, { duration: durationMs, easing: Easing.inOut(Easing.quad) }));
  }, [durationMs, playKey, progress, reduceMotion]);

  return (
    <View accessibilityLabel={accessibilityLabel} accessible style={styles.canvas} testID="doodle-replay">
      <Svg height="100%" viewBox={`0 0 ${DOODLE_GRID_SIZE} ${DOODLE_GRID_SIZE}`} width="100%">
        {timed.map((item, index) => (
          <ReplayStroke item={item} key={index} progress={progress} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    aspectRatio: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
    width: "100%",
  },
});
