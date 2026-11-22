import { StyleSheet, View, type StyleProp, type TextStyle } from "react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";

import { AppText, type AppTextColor } from "@/components/ui/AppText";
import { motion } from "@/theme/tokens";
import type { TextVariant } from "@/theme/typography";

type RollingNumberProps = {
  value: number | string;
  variant?: TextVariant;
  color?: AppTextColor;
  style?: StyleProp<TextStyle>;
};

/** Each character that changes rolls up into place, like a split-flap counter. */
export function RollingNumber({ value, variant = "display", color = "textPrimary", style }: RollingNumberProps) {
  const characters = String(value).split("");

  return (
    <View accessibilityLabel={String(value)} accessible style={styles.row}>
      {characters.map((character, index) => (
        // Slots are keyed from the right so the ones digit keeps its place when the length changes.
        <View key={`slot-${characters.length - index}`} style={styles.slot}>
          <Animated.View
            entering={FadeInDown.duration(motion.slow)}
            exiting={FadeOutUp.duration(motion.normal)}
            key={character}
          >
            <AppText color={color} style={style} variant={variant}>
              {character}
            </AppText>
          </Animated.View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
  },
  slot: {
    overflow: "hidden",
  },
});
