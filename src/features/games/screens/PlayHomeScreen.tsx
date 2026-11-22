import { useState } from "react";
import { Pressable, RefreshControl, StyleSheet, View } from "react-native";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { Breathing, Entrance } from "@/components/motion";
import { AppText, Card, Icon, InlineMessage, Screen, SectionHeader } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { GameTile } from "@/features/games/components/GameTile";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import { GAME_DETAILS, PLAY_GAMES } from "@/features/games/constants";
import { useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { useOpenGame } from "@/features/games/hooks/useOpenGame";
import { describeGameOutcome, findActiveSession, getSessionTurnStatus } from "@/features/games/logic";
import type { GameSessionSummary, PlayGame } from "@/features/games/types";
import { formatTimelineDateTime } from "@/lib/dates/format";
import { queryKeys } from "@/lib/query/queryKeys";
import { colors, radii, spacing } from "@/theme/tokens";

const RECENT_ROUNDS_SHOWN = 5;

function yourTurnCopy(summary: GameSessionSummary, partnerName: string): string {
  switch (summary.gameType) {
    case "this_or_that":
    case "guess_my_answer":
      return summary.submittedUserIds.length > 0 ? `${partnerName} has played. Your turn.` : "A new round is ready.";
    case "doodle_guess":
      return `${partnerName} drew something for you.`;
    case "tic_tac_toe":
    case "dots_and_boxes":
      return "It's your move.";
  }
}

function YourTurnCard({
  sessions,
  partnerName,
  onOpen,
}: {
  sessions: GameSessionSummary[];
  partnerName: string;
  onOpen: (session: GameSessionSummary) => void;
}) {
  return (
    <Card style={styles.yourTurn} testID="play-your-turn">
      <View style={styles.yourTurnHeader}>
        <Breathing scaleTo={1.25} style={styles.yourTurnDot} />
        <AppText color="primaryStrong" variant="overline">
          Waiting on you
        </AppText>
      </View>
      {sessions.map((session) => {
        const details = GAME_DETAILS[session.gameType];
        return (
          <Pressable
            accessibilityLabel={`${details.name}. ${yourTurnCopy(session, partnerName)}`}
            accessibilityRole="button"
            key={session.id}
            onPress={() => onOpen(session)}
            style={({ pressed }) => [styles.yourTurnRow, pressed ? styles.pressed : null]}
          >
            <AppText style={styles.rowEmoji}>{details.emoji}</AppText>
            <View style={styles.rowCopy}>
              <AppText variant="label">{details.name}</AppText>
              <AppText color="textSecondary" variant="caption">
                {yourTurnCopy(session, partnerName)}
              </AppText>
            </View>
            <Icon color="primary" name="arrow-forward" size={18} />
          </Pressable>
        );
      })}
    </Card>
  );
}

function RecentRounds({
  sessions,
  userId,
  partnerName,
  onOpen,
}: {
  sessions: GameSessionSummary[];
  userId: string | undefined;
  partnerName: string;
  onOpen: (session: GameSessionSummary) => void;
}) {
  return (
    <View style={styles.section}>
      <SectionHeader title="Recently played" />
      <Card padding="none">
        {sessions.map((session, index) => {
          const details = GAME_DETAILS[session.gameType];
          const outcome = describeGameOutcome(session, userId, partnerName);
          const when = formatTimelineDateTime(session.finishedAt ?? session.updatedAt);
          return (
            <Pressable
              accessibilityLabel={[details.name, outcome, when].filter(Boolean).join(". ")}
              accessibilityRole="button"
              disabled={session.status === "cancelled"}
              key={session.id}
              onPress={() => onOpen(session)}
              style={({ pressed }) => [
                styles.recentRow,
                index > 0 ? styles.recentDivider : null,
                pressed ? styles.pressed : null,
              ]}
            >
              <View style={[styles.recentEmoji, { backgroundColor: details.tint }]}>
                <AppText style={styles.rowEmoji}>{details.emoji}</AppText>
              </View>
              <View style={styles.rowCopy}>
                <AppText variant="label">{outcome}</AppText>
                <AppText color="textTertiary" variant="caption">
                  {[details.name, when].filter(Boolean).join(" · ")}
                </AppText>
              </View>
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

export function PlayHomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const coupleId = pairedData?.couple.id ?? null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "your partner";
  const games = useGameSummaries(coupleId);
  const { openGame, pendingGame } = useOpenGame(games.summaries);
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} />;
  }

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await queryClient.invalidateQueries({ queryKey: queryKeys.games.all });
    } finally {
      setIsRefreshing(false);
    }
  };

  const openSession = (session: GameSessionSummary) => router.push(`/(couple)/play/${session.id}`);
  const yourTurn = games.summaries.filter(
    (session) => session.status === "active" && getSessionTurnStatus(session, user?.id) === "your_turn"
  );
  const recent = games.summaries.filter((session) => session.status !== "active").slice(0, RECENT_ROUNDS_SHOWN);

  const tileStatus = (game: PlayGame): { label: string | null; tone: "primary" | "neutral" } => {
    if (pendingGame === game) {
      return { label: "Starting...", tone: "neutral" };
    }
    const active = findActiveSession(games.summaries, game);
    if (!active) {
      return { label: null, tone: "neutral" };
    }
    return getSessionTurnStatus(active, user?.id) === "your_turn"
      ? { label: "Your turn", tone: "primary" }
      : { label: `${partnerName}'s turn`, tone: "neutral" };
  };

  const rows = [PLAY_GAMES.slice(0, 2), PLAY_GAMES.slice(2, 4), PLAY_GAMES.slice(4, 6)];

  return (
    <Screen
      edges={["top"]}
      refreshControl={
        <RefreshControl
          colors={[colors.primary]}
          onRefresh={() => void handleRefresh()}
          refreshing={isRefreshing}
          tintColor={colors.primary}
        />
      }
      scroll
      subtitle={`Little games for you and ${partnerName}. Play in your own time, or right now together.`}
      testID="play-home"
      title="Play"
    >
      {games.friendlyError ? <InlineMessage message={games.friendlyError} tone="warning" /> : null}

      {yourTurn.length > 0 ? (
        <Entrance>
          <YourTurnCard onOpen={openSession} partnerName={partnerName} sessions={yourTurn} />
        </Entrance>
      ) : null}

      <View style={styles.grid}>
        {rows.map((row, rowIndex) => (
          <View key={row.join("-")} style={styles.row}>
            {row.map((game, columnIndex) => {
              const status = tileStatus(game);
              return (
                <Entrance index={rowIndex * 2 + columnIndex} key={game} style={styles.cell}>
                  <GameTile
                    disabled={pendingGame !== null}
                    game={game}
                    onPress={() => void openGame(game)}
                    statusLabel={status.label}
                    statusTone={status.tone}
                  />
                </Entrance>
              );
            })}
          </View>
        ))}
      </View>

      {recent.length > 0 ? (
        <RecentRounds onOpen={openSession} partnerName={partnerName} sessions={recent} userId={user?.id} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: spacing.md,
  },
  row: {
    flexDirection: "row",
    gap: spacing.md,
  },
  cell: {
    flex: 1,
  },
  section: {
    gap: spacing.md,
  },
  yourTurn: {
    backgroundColor: colors.primarySoft,
    borderColor: "transparent",
    gap: spacing.sm,
  },
  yourTurnHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  yourTurnDot: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    height: 8,
    width: 8,
  },
  yourTurnRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
  },
  rowEmoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  rowCopy: {
    flex: 1,
    gap: 2,
  },
  recentRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.lg,
  },
  recentDivider: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  recentEmoji: {
    alignItems: "center",
    borderRadius: radii.sm,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  pressed: {
    opacity: 0.8,
  },
});
