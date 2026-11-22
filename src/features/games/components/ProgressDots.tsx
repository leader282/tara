import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";

import { colors, radii, spacing, springs } from "@/theme/tokens";

function Dot({ state, accent }: { state: "done" | "current" | "todo"; accent: string }) {
  const animatedStyle = useAnimatedStyle(() => ({
    width: withSpring(state === "current" ? 22 : 8, springs.gentle),
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        { backgroundColor: state === "todo" ? colors.borderStrong : accent },
        animatedStyle,
      ]}
    />
  );
}

export function ProgressDots({ count, current, accent = colors.primary }: { count: number; current: number; accent?: string }) {
  return (
    <View
      accessibilityLabel={`Question ${Math.min(current + 1, count)} of ${count}`}
      accessible
      style={styles.row}
    >
      {Array.from({ length: count }, (_, index) => (
        <Dot
          accent={accent}
          key={index}
          state={index < current ? "done" : index === current ? "current" : "todo"}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
    justifyContent: "center",
  },
  dot: {
    borderRadius: radii.pill,
    height: 8,
  },
});
