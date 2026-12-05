import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";

import { useRouter } from "expo-router";

import { Breathing, Entrance } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Card, EmptyState, LoadingState, Screen } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { DoodleCanvas } from "@/features/games/components/DoodleCanvas";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import { GAME_DETAILS } from "@/features/games/constants";
import { useDoodleLiveChannel } from "@/features/games/hooks/useDoodleLiveChannel";
import { useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { findActiveSession } from "@/features/games/logic";
import { celebrateHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.doodle_guess;
const noop = () => undefined;

function WordBlanks({ pattern }: { pattern: string }) {
  return (
    <View accessibilityLabel={`${pattern.replace(/[^_]/g, "").length} letters`} accessible style={styles.blanks}>
      {pattern.split("").map((character, index) =>
        character === "_" ? (
          <View key={index} style={styles.blank} />
        ) : (
          <View key={index} style={styles.blankGap} />
        )
      )}
    </View>
  );
}

export function DoodleWatchScreen() {
  const router = useRouter();
  const goBack = useGoBack("/(couple)/play");
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "your partner";
  const summaries = useGameSummaries(pairedData?.couple.id);
  const live = useDoodleLiveChannel(pairedData?.couple.id, user?.id, "watcher");
  const navigatedRef = useRef(false);
  const waitingDoodle = findActiveSession(summaries.summaries, "doodle_guess");
  const readyToGuessId =
    live.sentSessionId ?? (waitingDoodle && waitingDoodle.createdBy !== user?.id ? waitingDoodle.id : null);

  useEffect(() => {
    if (!readyToGuessId || navigatedRef.current) {
      return;
    }
    navigatedRef.current = true;
    celebrateHaptic();
    router.replace(`/(couple)/play/${readyToGuessId}`);
  }, [readyToGuessId, router]);

  const backProps = { backLabel: "Back to Play", onBack: goBack };

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} {...backProps} />;
  }

  if (live.status === "connecting") {
    return (
      <Screen centered {...backProps}>
        <LoadingState label="Joining the drawing..." />
      </Screen>
    );
  }

  if (!live.partnerDrawing) {
    return (
      <Screen centered {...backProps}>
        <EmptyState
          actionLabel="Back to Play"
          description={
            live.status === "unavailable"
              ? "We couldn't connect right now. You'll still get the doodle when it's sent."
              : `${partnerName} isn't drawing right now. You'll get their doodle as soon as they send it.`
          }
          emoji={details.emoji}
          onActionPress={goBack}
          title="Nothing on the canvas yet"
        />
      </Screen>
    );
  }

  return (
    <Screen {...backProps} eyebrow={`${details.emoji}  Live`} scroll title={`${partnerName} is drawing`}>
      <Entrance>
        <Card padding="md" style={styles.header}>
          <View style={styles.liveRow}>
            <Breathing scaleTo={1.3} style={styles.liveDot} />
            <AppText color="success" variant="caption">
              Live
            </AppText>
          </View>
          {live.partnerDrawing.pattern ? <WordBlanks pattern={live.partnerDrawing.pattern} /> : null}
          <AppText align="center" color="textSecondary" variant="caption">
            Start thinking. You can guess as soon as they send it.
          </AppText>
        </Card>
      </Entrance>
      <DoodleCanvas color={colors.textPrimary} disabled onStrokeEnd={noop} strokes={live.strokes} width={1} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    gap: spacing.sm,
  },
  liveRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
  },
  liveDot: {
    backgroundColor: colors.success,
    borderRadius: radii.pill,
    height: 8,
    width: 8,
  },
  blanks: {
    alignItems: "flex-end",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
    minHeight: 12,
  },
  blank: {
    backgroundColor: colors.textSecondary,
    borderRadius: radii.pill,
    height: 3,
    width: 18,
  },
  blankGap: {
    width: 12,
  },
});
