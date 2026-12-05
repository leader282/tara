import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FlipInEasyY } from "react-native-reanimated";

import { useToast } from "@/components/feedback/ToastProvider";
import { RollingNumber } from "@/components/motion";
import { AppText, Card } from "@/components/ui";
import { GameOverBanner } from "@/features/games/components/GameOverBanner";
import { TurnHeader } from "@/features/games/components/TurnHeader";
import { usePlayGameMove } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { getPlayerIndex } from "@/features/games/logic";
import type { MemoryMatchSession } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { celebrateHaptic, rejectHaptic, tapHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const PLAYER_COLORS = [colors.primary, "#6A4FC2"] as const;
const PLAYER_TINTS = [colors.primarySoft, "#EEE8FB"] as const;
const WIN_EMOJIS = ["🎉", "🃏", "✨", "💗"];
// How long a missed pair stays face up before it turns back over.
const MISS_PEEK_MS = 1800;

type MemoryMatchGameProps = {
  session: MemoryMatchSession;
  userId: string;
  partnerName: string;
  onRematch: () => void;
  isStartingAgain: boolean;
};

export function MemoryMatchGame({ session, userId, partnerName, onRematch, isStartingAgain }: MemoryMatchGameProps) {
  const toast = useToast();
  const playMove = usePlayGameMove();
  const [pendingCard, setPendingCard] = useState<number | null>(null);
  const { state } = session;
  const isActive = session.status === "active";
  const reveal = useRevealOnce(session.id, session.status === "finished");
  const myIndex = getPlayerIndex(state.players, userId) ?? 0;
  const partnerIndex = myIndex === 0 ? 1 : 0;
  const isMyTurn = isActive && session.currentTurnUserId === userId;
  const lastTurn = state.last_turn;
  const lastTurnKey = lastTurn ? `${session.moveCount}` : null;
  const [hiddenTurn, setHiddenTurn] = useState<string | null>(null);
  const isPeeking = lastTurnKey !== null && hiddenTurn !== lastTurnKey;

  // A missed pair stays face up for a moment so both partners can memorize it.
  useEffect(() => {
    if (!lastTurnKey || lastTurn?.matched) {
      return;
    }
    const timer = setTimeout(() => setHiddenTurn(lastTurnKey), MISS_PEEK_MS);
    return () => clearTimeout(timer);
  }, [lastTurnKey, lastTurn?.matched]);

  const faceUpSymbol = (card: number): string | null => {
    const matchedSymbol = state.cards[card];
    if (matchedSymbol) {
      return matchedSymbol;
    }
    if (state.face_up?.card === card) {
      return state.face_up.symbol;
    }
    if (lastTurn && !lastTurn.matched && isPeeking && !state.face_up) {
      const position = lastTurn.cards.indexOf(card);
      if (position !== -1) {
        return lastTurn.symbols[position] ?? null;
      }
    }
    return null;
  };

  const flip = async (card: number) => {
    if (!isMyTurn || playMove.isPending || state.matched[card] !== -1 || state.face_up?.card === card) {
      return;
    }

    tapHaptic();
    setPendingCard(card);
    try {
      await playMove.mutateAsync({ sessionId: session.id, move: { card } });
    } catch (error) {
      rejectHaptic();
      toast.show({ tone: "warning", title: "That card didn't flip", message: toGameActionMessage(error) });
    } finally {
      setPendingCard(null);
    }
  };

  useEffect(() => {
    if (lastTurn?.matched && lastTurn.player === myIndex) {
      celebrateHaptic();
    }
  }, [lastTurnKey, lastTurn?.matched, lastTurn?.player, myIndex]);

  const turnHint = (() => {
    if (!isActive) {
      return null;
    }
    if (isMyTurn) {
      return state.face_up ? "Now find its match." : lastTurn?.matched && lastTurn.player === myIndex ? "A pair! Go again." : "Flip a card.";
    }
    return lastTurn && !lastTurn.matched && lastTurn.player === myIndex
      ? `No match. ${partnerName}'s turn.`
      : `${partnerName} is choosing...`;
  })();

  const outcome = (() => {
    const mine = state.scores[myIndex];
    const theirs = state.scores[partnerIndex];
    if (session.status === "cancelled") {
      return { emoji: "🌙", title: "This game was ended early", message: "Start a fresh one whenever you like.", celebrate: false };
    }
    if (session.winnerUserId === userId) {
      return { emoji: "🎉", title: "Sharpest memory!", message: `${mine} pairs to ${theirs}.`, celebrate: true };
    }
    if (session.winnerUserId) {
      return { emoji: "🏆", title: `${partnerName} remembered more`, message: `${theirs} pairs to ${mine}. Rematch?`, celebrate: false };
    }
    return { emoji: "🤝", title: "A perfect tie", message: `${mine} pairs each.`, celebrate: false };
  })();

  return (
    <View style={styles.container}>
      <TurnHeader
        isActive={isActive}
        isMyTurn={isMyTurn}
        me={{
          badge: <RollingNumber color="primaryStrong" value={state.scores[myIndex]} variant="label" />,
          accent: PLAYER_COLORS[myIndex],
          tint: PLAYER_TINTS[myIndex],
        }}
        partner={{
          badge: <RollingNumber color="textPrimary" value={state.scores[partnerIndex]} variant="label" />,
          accent: PLAYER_COLORS[partnerIndex],
          tint: PLAYER_TINTS[partnerIndex],
        }}
        partnerName={partnerName}
      />

      {turnHint ? (
        <AppText align="center" color="textSecondary" variant="caption">
          {turnHint}
        </AppText>
      ) : null}

      <Card padding="sm" style={styles.boardCard}>
        <View accessibilityLabel="Memory cards" style={styles.grid}>
          {state.matched.map((owner, card) => {
            const symbol = faceUpSymbol(card);
            const isPending = pendingCard === card;
            const canFlip = isMyTurn && owner === -1 && state.face_up?.card !== card && pendingCard === null;
            return (
              <Pressable
                accessibilityLabel={symbol ? `Card ${card + 1}, ${symbol}` : `Card ${card + 1}, face down`}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canFlip }}
                disabled={!canFlip}
                key={card}
                onPress={() => void flip(card)}
                style={({ pressed }) => [
                  styles.card,
                  symbol ? styles.cardFaceUp : null,
                  owner !== -1 ? { borderColor: PLAYER_COLORS[owner], backgroundColor: PLAYER_TINTS[owner] } : null,
                  isPending ? styles.cardPending : null,
                  pressed && canFlip ? styles.cardPressed : null,
                ]}
                testID={`memory-card-${card}`}
              >
                {symbol ? (
                  <Animated.View entering={FlipInEasyY.duration(260)} key={`${card}-${symbol}`}>
                    <AppText maxFontSizeMultiplier={1} style={styles.symbol}>
                      {symbol}
                    </AppText>
                  </Animated.View>
                ) : (
                  <AppText maxFontSizeMultiplier={1} style={styles.back}>
                    {isPending ? "…" : "💗"}
                  </AppText>
                )}
              </Pressable>
            );
          })}
        </View>
      </Card>

      {!isActive && reveal.phase !== "checking" ? (
        <GameOverBanner
          actionLabel="Rematch"
          actionLoading={isStartingAgain}
          burstEmojis={WIN_EMOJIS}
          celebrate={outcome.celebrate && reveal.isFresh}
          emoji={outcome.emoji}
          message={outcome.message}
          onAction={onRematch}
          title={outcome.title}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  boardCard: {
    alignSelf: "center",
    maxWidth: 420,
    width: "100%",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  card: {
    alignItems: "center",
    aspectRatio: 0.8,
    backgroundColor: "#6A4FC2",
    borderColor: "transparent",
    borderRadius: radii.md,
    borderWidth: 2,
    justifyContent: "center",
    width: "22.5%",
  },
  cardFaceUp: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
  },
  cardPending: {
    opacity: 0.7,
  },
  cardPressed: {
    transform: [{ scale: 0.96 }],
  },
  symbol: {
    fontSize: 30,
    lineHeight: 38,
  },
  back: {
    fontSize: 16,
    lineHeight: 22,
    opacity: 0.55,
  },
});
