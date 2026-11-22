import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { useToast } from "@/components/feedback/ToastProvider";
import { Breathing, popIn } from "@/components/motion";
import { AppText, Card } from "@/components/ui";
import { GameOverBanner } from "@/features/games/components/GameOverBanner";
import { TurnHeader } from "@/features/games/components/TurnHeader";
import { usePlayGameMove } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { getPlayerIndex, getTicTacToeMark } from "@/features/games/logic";
import type { TicTacToeSession } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { rejectHaptic, tapHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const MARK_COLORS = [colors.primary, "#3F6FB0"] as const;
const WIN_EMOJIS = ["🎉", "✨", "⭕", "💗"];

function Mark({ player, size = 40 }: { player: number; size?: number }) {
  return (
    <AppText
      maxFontSizeMultiplier={1}
      style={[styles.mark, { color: MARK_COLORS[player], fontSize: size, lineHeight: size * 1.2 }]}
    >
      {getTicTacToeMark(player)}
    </AppText>
  );
}

type TicTacToeGameProps = {
  session: TicTacToeSession;
  userId: string;
  partnerName: string;
  onRematch: () => void;
  isStartingAgain: boolean;
};

export function TicTacToeGame({ session, userId, partnerName, onRematch, isStartingAgain }: TicTacToeGameProps) {
  const toast = useToast();
  const playMove = usePlayGameMove();
  const [pendingCell, setPendingCell] = useState<number | null>(null);
  const isActive = session.status === "active";
  const isFinished = session.status === "finished";
  const reveal = useRevealOnce(session.id, isFinished);
  const myIndex = getPlayerIndex(session.state.players, userId) ?? 0;
  const partnerIndex = myIndex === 0 ? 1 : 0;
  const isMyTurn = isActive && session.currentTurnUserId === userId;
  const winningCells = new Set(session.state.winning_line ?? []);
  const lastCell = session.state.last_move?.cell ?? null;

  const play = async (cell: number) => {
    if (!isMyTurn || session.state.board[cell] !== -1 || playMove.isPending) {
      return;
    }

    tapHaptic();
    setPendingCell(cell);
    try {
      await playMove.mutateAsync({ sessionId: session.id, move: { cell } });
    } catch (error) {
      rejectHaptic();
      toast.show({ tone: "warning", title: "That move didn't go through", message: toGameActionMessage(error) });
    } finally {
      setPendingCell(null);
    }
  };

  const outcome = (() => {
    if (session.status === "cancelled") {
      return { emoji: "🌙", title: "This game was ended early", message: "Start a fresh one whenever you like.", celebrate: false };
    }
    if (session.winnerUserId === userId) {
      return { emoji: "🎉", title: "You won!", message: `A rematch might even the score with ${partnerName}.`, celebrate: true };
    }
    if (session.winnerUserId) {
      return { emoji: "🏆", title: `${partnerName} won this one`, message: "Rematch?", celebrate: false };
    }
    return { emoji: "🤝", title: "It's a draw", message: "Evenly matched.", celebrate: false };
  })();

  return (
    <View style={styles.container}>
      <TurnHeader
        isActive={isActive}
        isMyTurn={isMyTurn}
        me={{ badge: <Mark player={myIndex} size={16} />, accent: MARK_COLORS[myIndex], tint: colors.surface }}
        partner={{
          badge: <Mark player={partnerIndex} size={16} />,
          accent: MARK_COLORS[partnerIndex],
          tint: colors.surface,
        }}
        partnerName={partnerName}
      />

      <Card padding="md" style={styles.boardCard}>
        <View accessibilityLabel="Tic-tac-toe board" style={styles.board}>
          {[0, 1, 2].map((row) => (
            <View key={row} style={styles.boardRow}>
              {[0, 1, 2].map((column) => {
                const cell = row * 3 + column;
                const owner = session.state.board[cell] ?? -1;
                const shownOwner = owner === -1 && pendingCell === cell ? myIndex : owner;
                const isWinning = winningCells.has(cell);
                const canPlay = isMyTurn && owner === -1 && pendingCell === null;

                return (
                  <Pressable
                    accessibilityLabel={
                      shownOwner === -1
                        ? `Row ${row + 1}, column ${column + 1}, empty`
                        : `Row ${row + 1}, column ${column + 1}, ${shownOwner === myIndex ? "yours" : `${partnerName}'s`}`
                    }
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !canPlay }}
                    disabled={!canPlay}
                    key={cell}
                    onPress={() => void play(cell)}
                    style={({ pressed }) => [
                      styles.cell,
                      canPlay ? styles.cellOpen : null,
                      isWinning ? styles.cellWinning : null,
                      cell === lastCell && !isWinning ? styles.cellLast : null,
                      pressed ? styles.cellPressed : null,
                    ]}
                    testID={`ttt-cell-${cell}`}
                  >
                    {shownOwner !== -1 ? (
                      <Animated.View entering={popIn()} key={`${cell}-${shownOwner}`}>
                        <Breathing active={isWinning} scaleTo={1.15}>
                          <Mark player={shownOwner} />
                        </Breathing>
                      </Animated.View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ))}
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
    maxWidth: 380,
    width: "100%",
  },
  board: {
    aspectRatio: 1,
    gap: spacing.sm,
  },
  boardRow: {
    flex: 1,
    flexDirection: "row",
    gap: spacing.sm,
  },
  cell: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: "transparent",
    borderRadius: radii.md,
    borderWidth: 2,
    flex: 1,
    justifyContent: "center",
  },
  cellOpen: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  cellWinning: {
    backgroundColor: colors.successSoft,
    borderColor: colors.success,
  },
  cellLast: {
    borderColor: colors.borderStrong,
  },
  cellPressed: {
    opacity: 0.7,
  },
  mark: {
    fontWeight: "700",
    textAlign: "center",
  },
});
