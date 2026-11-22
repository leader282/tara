import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { Breathing } from "@/components/motion";
import { AppText } from "@/components/ui";
import { colors, radii, spacing } from "@/theme/tokens";

export type TurnPlayer = {
  badge: ReactNode;
  /** Border and turn-dot color. */
  accent: string;
  /** Badge background. */
  tint: string;
};

function PlayerChip({ name, player, isTurn }: { name: string; player: TurnPlayer; isTurn: boolean }) {
  return (
    <View style={[styles.chip, isTurn ? { borderColor: player.accent, backgroundColor: colors.surface } : null]}>
      <View style={[styles.badge, { backgroundColor: player.tint }]}>{player.badge}</View>
      <AppText numberOfLines={1} style={styles.name} variant="label">
        {name}
      </AppText>
    </View>
  );
}

type TurnHeaderProps = {
  me: TurnPlayer;
  partner: TurnPlayer;
  partnerName: string;
  isMyTurn: boolean;
  isActive: boolean;
};

export function TurnHeader({ me, partner, partnerName, isMyTurn, isActive }: TurnHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.players}>
        <PlayerChip isTurn={isActive && isMyTurn} name="You" player={me} />
        <PlayerChip isTurn={isActive && !isMyTurn} name={partnerName} player={partner} />
      </View>
      {isActive ? (
        <View accessibilityLiveRegion="polite" style={styles.turn}>
          <Breathing
            active={isMyTurn}
            scaleTo={1.35}
            style={[styles.turnDot, { backgroundColor: isMyTurn ? me.accent : colors.borderStrong }]}
          />
          <AppText color={isMyTurn ? "textPrimary" : "textSecondary"} variant="label">
            {isMyTurn ? "Your turn" : `${partnerName}'s turn, whenever they're ready`}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  players: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  chip: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: "transparent",
    borderRadius: radii.pill,
    borderWidth: 1.5,
    flex: 1,
    flexDirection: "row",
    gap: spacing.sm,
    padding: 6,
    paddingRight: spacing.md,
  },
  badge: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 28,
    justifyContent: "center",
    minWidth: 28,
    paddingHorizontal: 4,
  },
  name: {
    flexShrink: 1,
  },
  turn: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
  },
  turnDot: {
    borderRadius: radii.pill,
    height: 8,
    width: 8,
  },
});
