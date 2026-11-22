import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { EmojiBurst, popIn } from "@/components/motion";
import { AppText, Button, Card } from "@/components/ui";
import { celebrateHaptic } from "@/lib/haptics/haptics";
import { spacing } from "@/theme/tokens";

type GameOverBannerProps = {
  emoji: string;
  title: string;
  message?: string;
  /** Bursts and buzzes once, when the banner first appears. */
  celebrate?: boolean;
  burstEmojis?: readonly string[];
  actionLabel?: string;
  onAction?: () => void;
  actionLoading?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
};

export function GameOverBanner({
  emoji,
  title,
  message,
  celebrate = false,
  burstEmojis,
  actionLabel,
  onAction,
  actionLoading = false,
  secondaryLabel,
  onSecondary,
}: GameOverBannerProps) {
  const [burst, setBurst] = useState(0);
  const hasCelebratedRef = useRef(false);

  useEffect(() => {
    if (!celebrate || hasCelebratedRef.current) {
      return;
    }
    hasCelebratedRef.current = true;

    const timer = setTimeout(() => {
      setBurst(1);
      celebrateHaptic();
    }, 250);
    return () => clearTimeout(timer);
  }, [celebrate]);

  return (
    <Card style={styles.card} testID="game-over">
      <Animated.View entering={popIn(120)} style={styles.emojiWrap}>
        <AppText maxFontSizeMultiplier={1.1} style={styles.emoji}>
          {emoji}
        </AppText>
        <EmojiBurst emojis={burstEmojis} spread="around" trigger={burst} />
      </Animated.View>
      <View style={styles.copy}>
        <AppText accessibilityRole="header" align="center" variant="headline">
          {title}
        </AppText>
        {message ? (
          <AppText align="center" color="textSecondary" variant="bodyMuted">
            {message}
          </AppText>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Button loading={actionLoading} onPress={onAction} style={styles.action} title={actionLabel} />
      ) : null}
      {secondaryLabel && onSecondary ? (
        <Button onPress={onSecondary} size="md" style={styles.action} title={secondaryLabel} variant="ghost" />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: "center",
    gap: spacing.lg,
    overflow: "visible",
    paddingVertical: spacing.xl,
  },
  emojiWrap: {
    alignItems: "center",
    height: 64,
    justifyContent: "center",
    width: 64,
  },
  emoji: {
    fontSize: 48,
    lineHeight: 58,
  },
  copy: {
    alignItems: "center",
    gap: spacing.xs,
    maxWidth: 320,
  },
  action: {
    alignSelf: "stretch",
  },
});
