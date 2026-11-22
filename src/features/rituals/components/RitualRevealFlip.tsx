import type { ReactNode } from "react";
import { StyleSheet } from "react-native";

import { FlipReveal } from "@/components/motion";
import { AppText, Card } from "@/components/ui";
import { celebrateHaptic } from "@/lib/haptics/haptics";
import { spacing } from "@/theme/tokens";

type RitualRevealFlipProps = {
  isRevealed: boolean;
  /** The answer form or the waiting state, shown until both partners have answered. */
  unrevealed: ReactNode;
  revealed: ReactNode;
};

/**
 * Turns the ritual card over once both answers are in, whether the partner answered while you
 * watched or you were the second to answer.
 */
export function RitualRevealFlip({ isRevealed, unrevealed, revealed }: RitualRevealFlipProps) {
  return (
    <FlipReveal
      back={isRevealed ? <Card>{revealed}</Card> : null}
      front={
        isRevealed ? (
          <Card style={styles.revealing}>
            <AppText style={styles.emoji}>✨</AppText>
            <AppText align="center" variant="subtitle">
              Both answers are in
            </AppText>
          </Card>
        ) : (
          <Card>{unrevealed}</Card>
        )
      }
      onRevealed={celebrateHaptic}
      revealed={isRevealed}
    />
  );
}

const styles = StyleSheet.create({
  revealing: {
    alignItems: "center",
    flex: 1,
    gap: spacing.sm,
    justifyContent: "center",
  },
  emoji: {
    fontSize: 32,
    lineHeight: 40,
  },
});
