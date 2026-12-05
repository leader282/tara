import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useRouter } from "expo-router";

import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Button, EmptyState, Icon, InlineMessage, Screen, TextField } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import { GAME_DETAILS, TWO_TRUTHS_STATEMENT_MAX } from "@/features/games/constants";
import { TWO_TRUTHS_IDEAS } from "@/features/games/content";
import { useStartSecretRound } from "@/features/games/hooks/useGameActions";
import { useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { findActiveSession } from "@/features/games/logic";
import { confirmHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.two_truths;

function randomIdeas(count: number): string[] {
  return [...TWO_TRUTHS_IDEAS].sort(() => Math.random() - 0.5).slice(0, count);
}

export function NewTwoTruthsScreen() {
  const router = useRouter();
  const goBack = useGoBack("/(couple)/play");
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "your partner";
  const summaries = useGameSummaries(pairedData?.couple.id);
  const startRound = useStartSecretRound();
  const [statements, setStatements] = useState<[string, string, string]>(["", "", ""]);
  const [lie, setLie] = useState<number | null>(null);
  const [ideas, setIdeas] = useState(() => randomIdeas(3));

  const backProps = { backLabel: "Back to Play", onBack: goBack };

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} {...backProps} />;
  }

  const active = findActiveSession(summaries.summaries, "two_truths");
  if (active) {
    const isMine = active.createdBy === user?.id;
    return (
      <Screen centered {...backProps}>
        <EmptyState
          actionLabel={isMine ? "See your round" : "Spot the lie"}
          description={isMine ? `${partnerName} hasn't guessed yet.` : "Guess theirs first, then write three back."}
          emoji={details.emoji}
          onActionPress={() => router.replace(`/(couple)/play/${active.id}`)}
          title={isMine ? "Your three are still waiting" : `${partnerName} wrote three for you`}
        />
      </Screen>
    );
  }

  const isReady = statements.every((statement) => statement.trim().length > 0) && lie !== null;

  const send = async () => {
    if (!isReady || lie === null) {
      return;
    }
    try {
      const sessionId = await startRound.mutateAsync({ gameType: "two_truths", statements, lie });
      confirmHaptic();
      router.replace(`/(couple)/play/${sessionId}`);
    } catch {
      // The friendly message is shown from mutation state.
    }
  };

  return (
    <Screen
      {...backProps}
      eyebrow={`${details.emoji}  ${details.pace}`}
      footer={
        <Button
          disabled={!isReady}
          icon="paper-plane-outline"
          loading={startRound.isPending}
          onPress={() => void send()}
          testID="truths-send"
          title={`Send to ${partnerName}`}
        />
      }
      scroll
      title="Two truths and a lie"
    >
      <AppText color="textSecondary" variant="bodyMuted">
        {"Write two true things and one made-up thing, then tap the one that's the lie. Mix them up so it's not always the last one."}
      </AppText>

      <View style={styles.ideas}>
        <AppText color="textTertiary" variant="overline">
          Need ideas?
        </AppText>
        <Pressable
          accessibilityLabel="Show different ideas"
          accessibilityRole="button"
          onPress={() => setIdeas(randomIdeas(3))}
          style={styles.ideaList}
        >
          {ideas.map((idea) => (
            <AppText color="textSecondary" key={idea} variant="caption">
              {`• ${idea}`}
            </AppText>
          ))}
        </Pressable>
      </View>

      {statements.map((statement, index) => {
        const isLie = lie === index;
        return (
          <View key={index} style={styles.statement}>
            <TextField
              label={`Statement ${index + 1}`}
              maxLength={TWO_TRUTHS_STATEMENT_MAX}
              multiline
              onChangeText={(text) => {
                const next = [...statements] as [string, string, string];
                next[index] = text;
                setStatements(next);
              }}
              placeholder={index === 0 ? "I once met a famous chef" : index === 1 ? "I can't whistle" : "I've been to Iceland"}
              testID={`truths-statement-${index}`}
              value={statement}
            />
            <Pressable
              accessibilityLabel={`Statement ${index + 1} is the lie`}
              accessibilityRole="radio"
              accessibilityState={{ checked: isLie }}
              onPress={() => {
                selectionHaptic();
                setLie(index);
              }}
              style={[styles.lieToggle, isLie ? styles.lieToggleOn : null]}
              testID={`truths-lie-${index}`}
            >
              <Icon color={isLie ? "danger" : "textTertiary"} name={isLie ? "radio-button-on" : "radio-button-off"} size={18} />
              <AppText color={isLie ? "danger" : "textSecondary"} variant="caption">
                {isLie ? "This one's the lie" : "Make this the lie"}
              </AppText>
            </Pressable>
          </View>
        );
      })}

      {startRound.friendlyError ? <InlineMessage message={startRound.friendlyError} tone="danger" /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  ideas: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    gap: spacing.xs,
    padding: spacing.md,
  },
  ideaList: {
    gap: 2,
  },
  statement: {
    gap: spacing.xs,
  },
  lieToggle: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: radii.pill,
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
  },
  lieToggleOn: {
    backgroundColor: colors.dangerSoft,
  },
});
