import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { AppText, Icon } from "@/components/ui";
import { colors, radii, spacing, springs } from "@/theme/tokens";

type ChoiceCardProps = {
  label: string;
  emoji?: string;
  selected: boolean;
  onPress: () => void;
  accent?: string;
  tint?: string;
  size?: "large" | "compact";
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** A tappable answer that squeezes under the finger and settles with a little spring. */
export function ChoiceCard({
  label,
  emoji,
  selected,
  onPress,
  accent = colors.primary,
  tint = colors.primarySoft,
  size = "large",
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}: ChoiceCardProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const isLarge = size === "large";

  return (
    <Animated.View style={[style, animatedStyle]}>
      <Pressable
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled, selected }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => scale.set(withSpring(0.95, springs.snappy))}
        onPressOut={() => scale.set(withSpring(1, springs.bouncy))}
        style={[
          styles.card,
          isLarge ? styles.large : styles.compact,
          selected ? { backgroundColor: tint, borderColor: accent } : null,
          disabled && !selected ? styles.disabled : null,
        ]}
        testID={testID}
      >
        {emoji ? (
          <AppText maxFontSizeMultiplier={1.1} style={isLarge ? styles.emojiLarge : styles.emojiCompact}>
            {emoji}
          </AppText>
        ) : null}
        <AppText
          align={isLarge ? "center" : "left"}
          color={selected ? "textPrimary" : "textSecondary"}
          style={isLarge ? styles.labelLarge : styles.labelCompact}
          variant="label"
        >
          {label}
        </AppText>
        {selected ? (
          <View style={[styles.check, { backgroundColor: accent }, isLarge ? styles.checkLarge : null]}>
            <Icon color="textInverse" name="checkmark" size={12} />
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1.5,
  },
  large: {
    alignItems: "center",
    gap: spacing.sm,
    justifyContent: "center",
    minHeight: 150,
    padding: spacing.lg,
  },
  compact: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  disabled: {
    opacity: 0.55,
  },
  emojiLarge: {
    fontSize: 40,
    lineHeight: 48,
  },
  emojiCompact: {
    fontSize: 18,
    lineHeight: 24,
  },
  labelLarge: {
    fontSize: 16,
    lineHeight: 21,
  },
  labelCompact: {
    flex: 1,
  },
  check: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  checkLarge: {
    position: "absolute",
    right: spacing.sm,
    top: spacing.sm,
  },
});
