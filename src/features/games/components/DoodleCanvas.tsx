import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedProps, useSharedValue } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { DOODLE_GRID_SIZE } from "@/features/games/constants";
import { doodlePointsToPath } from "@/features/games/logic";
import type { DoodleStroke } from "@/features/games/types";
import { colors, radii } from "@/theme/tokens";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Skip points closer than this on the grid; it keeps strokes smooth and small.
const MIN_POINT_DISTANCE = 6;
const MAX_STROKE_COORDINATES = 3000;

type DoodleCanvasProps = {
  strokes: readonly DoodleStroke[];
  color: string;
  width: number;
  disabled?: boolean;
  onStrokeEnd: (stroke: DoodleStroke) => void;
};

export function DoodleCanvas({ strokes, color, width, disabled = false, onStrokeEnd }: DoodleCanvasProps) {
  const canvasSize = useSharedValue(1);
  const points = useSharedValue<number[]>([]);
  const path = useSharedValue("");

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .minDistance(0)
    .maxPointers(1)
    .onBegin((event) => {
      const size = Math.max(canvasSize.get(), 1);
      const x = Math.round(Math.min(Math.max(event.x / size, 0), 1) * DOODLE_GRID_SIZE);
      const y = Math.round(Math.min(Math.max(event.y / size, 0), 1) * DOODLE_GRID_SIZE);
      points.set([x, y]);
      path.set(`M${x} ${y} L${x} ${y}`);
    })
    .onUpdate((event) => {
      const current = points.get();
      if (current.length < 2 || current.length >= MAX_STROKE_COORDINATES) {
        return;
      }

      const size = Math.max(canvasSize.get(), 1);
      const x = Math.round(Math.min(Math.max(event.x / size, 0), 1) * DOODLE_GRID_SIZE);
      const y = Math.round(Math.min(Math.max(event.y / size, 0), 1) * DOODLE_GRID_SIZE);
      const lastX = current[current.length - 2];
      const lastY = current[current.length - 1];
      if (Math.hypot(x - lastX, y - lastY) < MIN_POINT_DISTANCE) {
        return;
      }

      points.modify((value) => {
        "worklet";
        value.push(x, y);
        return value;
      });
      path.set(`${path.get()} L${x} ${y}`);
    })
    .onFinalize(() => {
      const finished = points.get();
      if (finished.length >= 2) {
        scheduleOnRN(onStrokeEnd, { c: color, w: width, p: finished.slice() });
      }
      points.set([]);
      path.set("");
    });

  const livePathProps = useAnimatedProps(() => ({ d: path.get() }));

  return (
    <GestureDetector gesture={pan}>
      <View
        accessibilityHint="Draw with one finger"
        accessibilityLabel="Drawing canvas"
        onLayout={(event) => canvasSize.set(event.nativeEvent.layout.width)}
        style={styles.canvas}
        testID="doodle-canvas"
      >
        <Svg height="100%" viewBox={`0 0 ${DOODLE_GRID_SIZE} ${DOODLE_GRID_SIZE}`} width="100%">
          {strokes.map((stroke, index) => (
            <Path
              d={doodlePointsToPath(stroke.p)}
              fill="none"
              key={index}
              stroke={stroke.c}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={stroke.w}
            />
          ))}
          <AnimatedPath
            animatedProps={livePathProps}
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={width}
          />
        </Svg>
      </View>
    </GestureDetector>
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
