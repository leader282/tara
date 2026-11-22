import type { PropsWithChildren } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated from "react-native-reanimated";

import { enterUp } from "@/components/motion/presets";

type EntranceProps = PropsWithChildren<{
  /** Position in a list of entering items; each one waits a little longer. */
  index?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}>;

export function Entrance({ index = 0, style, testID, children }: EntranceProps) {
  return (
    <Animated.View entering={enterUp(index)} style={style} testID={testID}>
      {children}
    </Animated.View>
  );
}
