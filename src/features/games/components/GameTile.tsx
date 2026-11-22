import { StyleSheet, View } from "react-native";

import { AppText, Badge, Card, type BadgeTone } from "@/components/ui";
import { GAME_DETAILS } from "@/features/games/constants";
import type { PlayGame } from "@/features/games/types";
import { radii, spacing } from "@/theme/tokens";

type GameTileProps = {
  game: PlayGame;
  statusLabel?: string | null;
  statusTone?: BadgeTone;
  disabled?: boolean;
  onPress: () => void;
};

export function GameTile({ game, statusLabel, statusTone = "neutral", disabled = false, onPress }: GameTileProps) {
  const details = GAME_DETAILS[game];

  return (
    <Card
      accessibilityHint={details.tagline}
      accessibilityLabel={[details.name, statusLabel].filter(Boolean).join(", ")}
      onPress={disabled ? undefined : onPress}
      padding="md"
      style={[styles.tile, disabled ? styles.disabled : null]}
      testID={`game-tile-${game}`}
    >
      <View style={[styles.emojiWell, { backgroundColor: details.tint }]}>
        <AppText maxFontSizeMultiplier={1.1} style={styles.emoji}>
          {details.emoji}
        </AppText>
      </View>
      <View style={styles.copy}>
        <AppText numberOfLines={1} style={styles.name} variant="label">
          {details.name}
        </AppText>
        <AppText color="textSecondary" numberOfLines={2} variant="caption">
          {details.tagline}
        </AppText>
      </View>
      <Badge label={statusLabel ?? details.pace} tone={statusLabel ? statusTone : "neutral"} />
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    gap: spacing.md,
    minHeight: 168,
  },
  disabled: {
    opacity: 0.6,
  },
  emojiWell: {
    alignItems: "center",
    borderRadius: radii.md,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  emoji: {
    fontSize: 26,
    lineHeight: 32,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontSize: 15,
    lineHeight: 20,
  },
});
