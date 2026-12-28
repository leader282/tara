import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { useToast } from "@/components/feedback/ToastProvider";
import { EmojiBurst, Entrance } from "@/components/motion";
import { AppText, Button, Card } from "@/components/ui";
import { ChoiceCard } from "@/features/games/components/ChoiceCard";
import { WaitingForPartner } from "@/features/games/components/WaitingForPartner";
import { GAME_DETAILS } from "@/features/games/constants";
import { useSubmitSecretGuess } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import type { GameAnswers, TwoTruthsAnswer, TwoTruthsSession } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { celebrateHaptic, rejectHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.two_truths;
const BURST_EMOJIS = ["🕵️", "✨", "💗"];

type TwoTruthsGameProps = {
  session: TwoTruthsSession;
  answers: GameAnswers<TwoTruthsAnswer>;
  userId: string;
  partnerName: string;
  onPlayAgain: () => void;
};

export function TwoTruthsGame({ session, answers, userId, partnerName, onPlayAgain }: TwoTruthsGameProps) {
  const toast = useToast();
  const submitGuess = useSubmitSecretGuess();
  const [selected, setSelected] = useState<number | null>(null);
  const { phase, isFresh } = useRevealOnce(session.id, session.status === "finished");
  const { statements, result, guess } = session.state;
  const isAuthor = session.createdBy === userId;
  const lie = result?.lie ?? answers.mine?.lie ?? answers.partner?.lie ?? null;

  const sendGuess = async () => {
    if (selected === null) {
      return;
    }
    try {
      const outcome = await submitGuess.mutateAsync({ sessionId: session.id, guess: { index: selected } });
      if (outcome.isCorrect) {
        celebrateHaptic();
      } else {
        rejectHaptic();
      }
    } catch (error) {
      toast.show({ tone: "warning", title: "Your guess didn't go through", message: toGameActionMessage(error) });
    }
  };

  if (session.status === "active" && isAuthor) {
    return (
      <View style={styles.container}>
        <Entrance>
          <WaitingForPartner
            emoji={details.emoji}
            message={`${partnerName} is deciding which one you made up.`}
            title="Your three are sent"
          />
        </Entrance>
        <Card padding="md" style={styles.list}>
          {statements.map((statement, index) => (
            <View key={index} style={styles.ownLine}>
              <AppText variant="body">{statement}</AppText>
              {answers.mine?.lie === index ? (
                <AppText color="textTertiary" variant="caption">
                  Your lie
                </AppText>
              ) : null}
            </View>
          ))}
        </Card>
      </View>
    );
  }

  if (session.status === "active") {
    return (
      <View style={styles.container}>
        <Card style={styles.prompt}>
          <AppText align="center" variant="headline">
            {`Which one did ${partnerName} make up?`}
          </AppText>
          <AppText align="center" color="textSecondary" variant="caption">
            Two are true. You get one guess.
          </AppText>
        </Card>
        <View style={styles.list}>
          {statements.map((statement, index) => (
            <ChoiceCard
              accent={details.accent}
              key={index}
              label={statement}
              onPress={() => {
                selectionHaptic();
                setSelected(index);
              }}
              selected={selected === index}
              size="compact"
              testID={`truths-pick-${index}`}
              tint={details.tint}
            />
          ))}
        </View>
        <Button
          disabled={selected === null}
          icon="search-outline"
          loading={submitGuess.isPending}
          onPress={() => void sendGuess()}
          testID="truths-guess"
          title="That's the lie"
        />
      </View>
    );
  }

  if (phase === "checking") {
    return null;
  }

  const guessedRight = result?.guessed ?? false;
  const iWon = session.winnerUserId === userId;
  const title = session.status === "cancelled"
    ? "This round was ended early"
    : isAuthor
      ? guessedRight
        ? `${partnerName} saw right through you`
        : `You fooled ${partnerName}!`
      : guessedRight
        ? "You spotted the lie!"
        : `${partnerName} fooled you`;

  return (
    <View style={styles.container}>
      <Card style={styles.prompt}>
        <AppText align="center" style={styles.resultEmoji}>
          {session.status === "cancelled" ? "🌙" : guessedRight ? "🕵️" : "🤥"}
        </AppText>
        <AppText align="center" variant="headline">
          {title}
        </AppText>
        <EmojiBurst emojis={BURST_EMOJIS} spread="around" trigger={iWon && isFresh ? 1 : 0} />
      </Card>

      <View style={styles.list}>
        {statements.map((statement, index) => {
          const isLie = index === lie;
          const wasGuessed = index === guess;
          return (
            <View key={index} style={[styles.revealLine, isLie ? styles.revealLie : styles.revealTruth]}>
              <AppText variant="bodyStrong">{statement}</AppText>
              <AppText color={isLie ? "danger" : "success"} variant="caption">
                {[isLie ? "The lie" : "True", wasGuessed ? (isAuthor ? `${partnerName}'s guess` : "Your guess") : null]
                  .filter(Boolean)
                  .join(" · ")}
              </AppText>
            </View>
          );
        })}
      </View>

      <AppText align="center" color="textSecondary" variant="caption">
        The truths are the best part. Ask about them.
      </AppText>
      <Button onPress={onPlayAgain} testID="truths-again" title={isAuthor ? "Write another three" : "Write three of your own"} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  prompt: {
    alignItems: "center",
    gap: spacing.sm,
    overflow: "visible",
  },
  list: {
    gap: spacing.sm,
  },
  ownLine: {
    gap: 2,
  },
  resultEmoji: {
    fontSize: 40,
    lineHeight: 48,
  },
  revealLine: {
    borderRadius: radii.md,
    borderWidth: 1.5,
    gap: 2,
    padding: spacing.md,
  },
  revealLie: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
  },
  revealTruth: {
    backgroundColor: colors.successSoft,
    borderColor: "transparent",
  },
});
