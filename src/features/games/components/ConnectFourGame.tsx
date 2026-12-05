import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";

import { useToast } from "@/components/feedback/ToastProvider";
import { Breathing } from "@/components/motion";
import { Card } from "@/components/ui";
import { GameOverBanner } from "@/features/games/components/GameOverBanner";
import { TurnHeader } from "@/features/games/components/TurnHeader";
import { usePlayGameMove } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { getConnectFourDropCell, getPlayerIndex } from "@/features/games/logic";
import type { ConnectFourSession } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { rejectHaptic, tapHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const PIECE_COLORS = ["#D2483C", "#E9B23A"] as const;
const PIECE_TINTS = ["#FBE1DE", "#FCEFD2"] as const;
const WIN_EMOJIS = ["🎉", "🔴", "🟡", "✨"];

function Piece({ player, size = "100%" }: { player: number; size?: number | "100%" }) {
  return <View style={[styles.piece, { backgroundColor: PIECE_COLORS[player], width: size, height: size }]} />;
}

type ConnectFourGameProps = {
  session: ConnectFourSession;
  userId: string;
  partnerName: string;
  onRematch: () => void;
  isStartingAgain: boolean;
};

export function ConnectFourGame({ session, userId, partnerName, onRematch, isStartingAgain }: ConnectFourGameProps) {
  const toast = useToast();
  const playMove = usePlayGameMove();
  const [pendingCell, setPendingCell] = useState<number | null>(null);
  const { state } = session;
  const isActive = session.status === "active";
  const reveal = useRevealOnce(session.id, session.status === "finished");
  const myIndex = getPlayerIndex(state.players, userId) ?? 0;
  const partnerIndex = myIndex === 0 ? 1 : 0;
  const isMyTurn = isActive && session.currentTurnUserId === userId;
  const winningCells = new Set(state.winning_line ?? []);
  const lastCell = state.last_move?.cell ?? null;

  const drop = async (col: number) => {
    if (!isMyTurn || playMove.isPending) {
      return;
    }
    const cell = getConnectFourDropCell(state.board, state.cols, col);
    if (cell === null) {
      rejectHaptic();
      return;
    }

    tapHaptic();
    setPendingCell(cell);
    try {
      await playMove.mutateAsync({ sessionId: session.id, move: { col } });
    } catch (error) {
      rejectHaptic();
      toast.show({ tone: "warning", title: "That piece didn't drop", message: toGameActionMessage(error) });
    } finally {
      setPendingCell(null);
    }
  };

  const outcome = (() => {
    if (session.status === "cancelled") {
      return { emoji: "🌙", title: "This game was ended early", message: "Start a fresh one whenever you like.", celebrate: false };
    }
    if (session.winnerUserId === userId) {
      return { emoji: "🎉", title: "Four in a row!", message: `You beat ${partnerName}. Rematch?`, celebrate: true };
    }
    if (session.winnerUserId) {
      return { emoji: "🏆", title: `${partnerName} connected four`, message: "Want a rematch?", celebrate: false };
    }
    return { emoji: "🤝", title: "The board is full", message: "A draw. Evenly matched.", celebrate: false };
  })();

  return (
    <View style={styles.container}>
      <TurnHeader
        isActive={isActive}
        isMyTurn={isMyTurn}
        me={{ badge: <Piece player={myIndex} size={14} />, accent: PIECE_COLORS[myIndex], tint: PIECE_TINTS[myIndex] }}
        partner={{
          badge: <Piece player={partnerIndex} size={14} />,
          accent: PIECE_COLORS[partnerIndex],
          tint: PIECE_TINTS[partnerIndex],
        }}
        partnerName={partnerName}
      />

      <Card padding="sm" style={styles.boardCard}>
        <View accessibilityLabel="Connect Four board" style={styles.board}>
          {Array.from({ length: state.cols }, (_, col) => {
            const canDrop = isMyTurn && pendingCell === null && getConnectFourDropCell(state.board, state.cols, col) !== null;
            return (
              <Pressable
                accessibilityLabel={`Drop a piece in column ${col + 1}`}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canDrop }}
                disabled={!canDrop}
                key={col}
                onPress={() => void drop(col)}
                style={({ pressed }) => [styles.column, canDrop && pressed ? styles.columnPressed : null]}
                testID={`c4-col-${col}`}
              >
                {Array.from({ length: state.rows }, (_, row) => {
                  const cell = row * state.cols + col;
                  const owner = state.board[cell] ?? -1;
                  const shownOwner = owner === -1 && pendingCell === cell ? myIndex : owner;
                  const isWinning = winningCells.has(cell);
                  return (
                    <View
                      key={cell}
                      style={[styles.slot, isWinning ? styles.slotWinning : null, cell === lastCell && !isWinning ? styles.slotLast : null]}
                    >
                      {shownOwner !== -1 ? (
                        <Animated.View
                          entering={cell === lastCell || cell === pendingCell ? FadeInUp.springify().damping(14) : undefined}
                          key={`${cell}-${shownOwner}`}
                          style={styles.pieceWrap}
                        >
                          <Breathing active={isWinning} scaleTo={1.12} style={styles.pieceWrap}>
                            <Piece player={shownOwner} />
                          </Breathing>
                        </Animated.View>
                      ) : null}
                    </View>
                  );
                })}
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
    backgroundColor: "#3A5BA0",
    borderColor: "transparent",
    maxWidth: 420,
    width: "100%",
  },
  board: {
    aspectRatio: 7 / 6,
    flexDirection: "row",
    gap: 4,
  },
  column: {
    borderRadius: radii.sm,
    flex: 1,
    gap: 4,
  },
  columnPressed: {
    backgroundColor: "rgba(255, 255, 255, 0.14)",
  },
  slot: {
    alignItems: "center",
    aspectRatio: 1,
    backgroundColor: colors.surface,
    borderColor: "transparent",
    borderRadius: radii.pill,
    borderWidth: 2,
    justifyContent: "center",
    overflow: "hidden",
  },
  slotWinning: {
    borderColor: colors.gold,
  },
  slotLast: {
    borderColor: "rgba(255, 255, 255, 0.85)",
  },
  pieceWrap: {
    height: "100%",
    width: "100%",
  },
  piece: {
    borderRadius: radii.pill,
  },
});
