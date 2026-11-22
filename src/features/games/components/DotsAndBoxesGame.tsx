import { useState } from "react";
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { useToast } from "@/components/feedback/ToastProvider";
import { popIn, RollingNumber } from "@/components/motion";
import { AppText, Card } from "@/components/ui";
import { GameOverBanner } from "@/features/games/components/GameOverBanner";
import { TurnHeader } from "@/features/games/components/TurnHeader";
import { usePlayGameMove } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { getDotsEdgeEndpoints, getPlayerIndex } from "@/features/games/logic";
import type { DotsAndBoxesSession, DotsEdgeKind } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { rejectHaptic, tapHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const PLAYER_COLORS = [colors.primary, "#3F6FB0"] as const;
const PLAYER_TINTS = [colors.primarySoft, colors.infoSoft] as const;
const BOARD_PADDING = 18;
const DOT_SIZE = 12;
const LINE_THICKNESS = 6;
const WIN_EMOJIS = ["🎉", "✨", "🔲", "💗"];

type PendingEdge = { edge: DotsEdgeKind; index: number } | null;

type DotsAndBoxesGameProps = {
  session: DotsAndBoxesSession;
  userId: string;
  partnerName: string;
  onRematch: () => void;
  isStartingAgain: boolean;
};

export function DotsAndBoxesGame({ session, userId, partnerName, onRematch, isStartingAgain }: DotsAndBoxesGameProps) {
  const toast = useToast();
  const playMove = usePlayGameMove();
  const [boardWidth, setBoardWidth] = useState(0);
  const [pendingEdge, setPendingEdge] = useState<PendingEdge>(null);
  const { state } = session;
  const isActive = session.status === "active";
  const reveal = useRevealOnce(session.id, session.status === "finished");
  const myIndex = getPlayerIndex(state.players, userId) ?? 0;
  const partnerIndex = myIndex === 0 ? 1 : 0;
  const isMyTurn = isActive && session.currentTurnUserId === userId;
  const lastMove = state.last_move;

  const spacingBetweenDots = boardWidth > 0 ? (boardWidth - BOARD_PADDING * 2) / state.cols : 0;
  const hitThickness = Math.min(spacingBetweenDots * 0.45, 34);
  const dotX = (col: number) => BOARD_PADDING + col * spacingBetweenDots;
  const dotY = (row: number) => BOARD_PADDING + row * spacingBetweenDots;

  const play = async (edge: DotsEdgeKind, index: number) => {
    if (!isMyTurn || playMove.isPending || state[edge][index] !== -1) {
      return;
    }

    tapHaptic();
    setPendingEdge({ edge, index });
    try {
      await playMove.mutateAsync({ sessionId: session.id, move: { edge, index } });
    } catch (error) {
      rejectHaptic();
      toast.show({ tone: "warning", title: "That line didn't go through", message: toGameActionMessage(error) });
    } finally {
      setPendingEdge(null);
    }
  };

  const renderEdge = (edge: DotsEdgeKind, index: number) => {
    const owner = state[edge][index] ?? -1;
    const isPending = pendingEdge?.edge === edge && pendingEdge.index === index;
    const shownOwner = owner === -1 && isPending ? myIndex : owner;
    const isLast = lastMove?.edge === edge && lastMove.index === index;
    const canPlay = isMyTurn && owner === -1 && !pendingEdge;
    const { row, col } = getDotsEdgeEndpoints(edge, index, state.cols);
    const length = spacingBetweenDots - DOT_SIZE;

    const hitStyle =
      edge === "h"
        ? { left: dotX(col) + DOT_SIZE / 2, top: dotY(row) - hitThickness / 2, width: length, height: hitThickness }
        : { left: dotX(col) - hitThickness / 2, top: dotY(row) + DOT_SIZE / 2, width: hitThickness, height: length };
    const lineStyle = edge === "h" ? styles.lineHorizontal : styles.lineVertical;

    return (
      <Pressable
        accessibilityLabel={`${edge === "h" ? "Horizontal" : "Vertical"} line ${index + 1}${
          shownOwner === -1 ? "" : shownOwner === myIndex ? ", yours" : `, ${partnerName}'s`
        }`}
        accessibilityRole="button"
        accessibilityState={{ disabled: !canPlay }}
        disabled={!canPlay}
        hitSlop={4}
        key={`${edge}-${index}`}
        onPress={() => void play(edge, index)}
        style={[styles.edgeHit, hitStyle]}
        testID={`dots-${edge}-${index}`}
      >
        {shownOwner === -1 ? (
          <View style={[lineStyle, styles.lineEmpty, canPlay ? styles.lineOpen : null]} />
        ) : (
          <Animated.View
            entering={FadeIn.duration(260)}
            key={`drawn-${shownOwner}`}
            style={[lineStyle, { backgroundColor: PLAYER_COLORS[shownOwner] }, isLast ? styles.lineLast : null]}
          />
        )}
      </Pressable>
    );
  };

  const outcome = (() => {
    const myScore = state.scores[myIndex];
    const theirScore = state.scores[partnerIndex];
    if (session.status === "cancelled") {
      return { emoji: "🌙", title: "This game was ended early", message: "Start a fresh one whenever you like.", celebrate: false };
    }
    if (session.winnerUserId === userId) {
      return { emoji: "🎉", title: "You won!", message: `${myScore} boxes to ${theirScore}.`, celebrate: true };
    }
    if (session.winnerUserId) {
      return { emoji: "🏆", title: `${partnerName} won this one`, message: `${theirScore} boxes to ${myScore}. Rematch?`, celebrate: false };
    }
    return { emoji: "🤝", title: "It's a draw", message: `${myScore} boxes each.`, celebrate: false };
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
          badge: <RollingNumber color="info" value={state.scores[partnerIndex]} variant="label" />,
          accent: PLAYER_COLORS[partnerIndex],
          tint: PLAYER_TINTS[partnerIndex],
        }}
        partnerName={partnerName}
      />

      <Card padding="sm" style={styles.boardCard}>
        <View
          accessibilityLabel="Dots and boxes board"
          onLayout={(event: LayoutChangeEvent) => setBoardWidth(event.nativeEvent.layout.width)}
          style={styles.board}
        >
          {boardWidth > 0 ? (
            <>
              {state.boxes.map((owner, box) => {
                if (owner === -1) {
                  return null;
                }
                const row = Math.floor(box / state.cols);
                const col = box % state.cols;
                return (
                  <Animated.View
                    entering={popIn()}
                    key={`box-${box}-${owner}`}
                    style={[
                      styles.box,
                      {
                        backgroundColor: PLAYER_TINTS[owner],
                        height: spacingBetweenDots - LINE_THICKNESS,
                        left: dotX(col) + LINE_THICKNESS / 2,
                        top: dotY(row) + LINE_THICKNESS / 2,
                        width: spacingBetweenDots - LINE_THICKNESS,
                      },
                    ]}
                  >
                    <AppText color={owner === myIndex ? "primaryStrong" : "info"} variant="label">
                      {owner === myIndex ? "You" : partnerName.slice(0, 1).toUpperCase()}
                    </AppText>
                  </Animated.View>
                );
              })}
              {state.h.map((_, index) => renderEdge("h", index))}
              {state.v.map((_, index) => renderEdge("v", index))}
              {Array.from({ length: (state.rows + 1) * (state.cols + 1) }, (_, dot) => {
                const row = Math.floor(dot / (state.cols + 1));
                const col = dot % (state.cols + 1);
                return (
                  <View
                    key={`dot-${dot}`}
                    pointerEvents="none"
                    style={[styles.dot, { left: dotX(col) - DOT_SIZE / 2, top: dotY(row) - DOT_SIZE / 2 }]}
                  />
                );
              })}
            </>
          ) : null}
        </View>
      </Card>

      {isActive ? (
        <AppText align="center" color="textTertiary" variant="caption">
          Close a box and you get another line.
        </AppText>
      ) : null}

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
    maxWidth: 400,
    width: "100%",
  },
  board: {
    aspectRatio: 1,
    width: "100%",
  },
  edgeHit: {
    alignItems: "center",
    justifyContent: "center",
    position: "absolute",
  },
  lineHorizontal: {
    borderRadius: radii.pill,
    height: LINE_THICKNESS,
    width: "100%",
  },
  lineVertical: {
    borderRadius: radii.pill,
    height: "100%",
    width: LINE_THICKNESS,
  },
  lineEmpty: {
    backgroundColor: colors.border,
    opacity: 0.5,
  },
  lineOpen: {
    backgroundColor: colors.borderStrong,
    opacity: 1,
  },
  lineLast: {
    boxShadow: "0px 0px 8px rgba(184, 82, 74, 0.45)",
  },
  box: {
    alignItems: "center",
    borderRadius: radii.xs,
    justifyContent: "center",
    position: "absolute",
  },
  dot: {
    backgroundColor: colors.textPrimary,
    borderRadius: radii.pill,
    height: DOT_SIZE,
    position: "absolute",
    width: DOT_SIZE,
  },
});
