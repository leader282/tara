import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Breathing } from "@/components/motion";
import { AppText, Card } from "@/components/ui";
import { colors, radii, spacing } from "@/theme/tokens";

type WaitingForPartnerProps = {
  title: string;
  message: string;
  emoji?: string;
  children?: ReactNode;
};

export function WaitingForPartner({ title, message, emoji = "💞", children }: WaitingForPartnerProps) {
  return (
    <Card style={styles.card} testID="game-waiting">
      <Breathing scaleTo={1.1} style={styles.emojiWell}>
        <AppText maxFontSizeMultiplier={1.1} style={styles.emoji}>
          {emoji}
        </AppText>
      </Breathing>
      <View style={styles.copy}>
        <AppText align="center" variant="subtitle">
          {title}
        </AppText>
        <AppText align="center" color="textSecondary" variant="bodyMuted">
          {message}
        </AppText>
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: spacing.lg,
    paddingVertical: spacing["2xl"],
  },
  emojiWell: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    height: 72,
    justifyContent: "center",
    width: 72,
  },
  emoji: {
    fontSize: 32,
    lineHeight: 40,
  },
  copy: {
    alignItems: "center",
    gap: spacing.xs,
    maxWidth: 320,
  },
});
