import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { useRouter } from "expo-router";

import { Entrance } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Button, InlineMessage, OptionCard, Screen } from "@/components/ui";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import { GAME_DETAILS } from "@/features/games/constants";
import { HEART_TO_HEART_LEVELS, pickHeartToHeartRound } from "@/features/games/content";
import { useStartGame } from "@/features/games/hooks/useGameActions";
import { useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { getRecentQuestionIds } from "@/features/games/logic";
import type { HeartToHeartLevel } from "@/features/games/types";
import { confirmHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { spacing } from "@/theme/tokens";

const details = GAME_DETAILS.heart_to_heart;

export function NewHeartToHeartScreen() {
  const router = useRouter();
  const goBack = useGoBack("/(couple)/play");
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "your partner";
  const summaries = useGameSummaries(pairedData?.couple.id);
  const startGame = useStartGame();
  const [level, setLevel] = useState<HeartToHeartLevel>("light");

  const backProps = { backLabel: "Back to Play", onBack: goBack };

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} {...backProps} />;
  }

  const start = async () => {
    try {
      const questions = pickHeartToHeartRound(level, getRecentQuestionIds(summaries.summaries, "heart_to_heart"));
      const result = await startGame.mutateAsync({ gameType: "heart_to_heart", level, questions });
      confirmHaptic();
      router.replace(`/(couple)/play/${result.gameSessionId}`);
    } catch {
      // The friendly message is shown from mutation state.
    }
  };

  return (
    <Screen
      {...backProps}
      eyebrow={`${details.emoji}  ${details.pace}`}
      footer={
        <Button loading={startGame.isPending} onPress={() => void start()} testID="heart-start" title="Start the round" />
      }
      scroll
      title="How deep tonight?"
    >
      <AppText color="textSecondary" variant="bodyMuted">
        {`You'll both answer the same three questions. Answers stay hidden until ${partnerName} has written theirs too.`}
      </AppText>
      <View style={styles.levels}>
        {HEART_TO_HEART_LEVELS.map((option, index) => (
          <Entrance index={index} key={option.level}>
            <OptionCard
              description={option.description}
              emoji={option.emoji}
              label={option.title}
              onPress={() => {
                selectionHaptic();
                setLevel(option.level);
              }}
              selected={level === option.level}
            />
          </Entrance>
        ))}
      </View>
      {startGame.friendlyError ? <InlineMessage message={startGame.friendlyError} tone="danger" /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  levels: {
    gap: spacing.sm,
  },
});
