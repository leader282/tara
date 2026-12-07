import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";

import { EmojiBurst, Entrance, RollingNumber } from "@/components/motion";
import { AppText, Button, Card, InlineMessage, TextField } from "@/components/ui";
import { ProgressDots } from "@/features/games/components/ProgressDots";
import { WaitingForPartner } from "@/features/games/components/WaitingForPartner";
import { FINISH_SENTENCE_ANSWER_MAX, GAME_DETAILS } from "@/features/games/constants";
import { useRateFinishSentence, useSubmitGameAnswer } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { SENTENCE_RATING_LABELS, scoreSentenceGuesses } from "@/features/games/logic";
import type {
  FinishSentenceAnswer,
  FinishSentenceSession,
  GameAnswers,
  PromptQuestion,
  SentenceRating,
} from "@/features/games/types";
import { confirmHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.finish_sentence;
const RATING_EMOJIS = ["🙈", "🙂", "🎯"] as const;
const BURST_EMOJIS = ["✍️", "🎯", "💗"];

function AnswerRound({ questions, sessionId, partnerName }: { questions: PromptQuestion[]; sessionId: string; partnerName: string }) {
  const submitAnswer = useSubmitGameAnswer();
  const [mine, setMine] = useState<string[]>(() => questions.map(() => ""));
  const [guesses, setGuesses] = useState<string[]>(() => questions.map(() => ""));
  const [index, setIndex] = useState(0);
  const question = questions[index];
  const isLast = index === questions.length - 1;
  const isComplete = Boolean(mine[index]?.trim() && guesses[index]?.trim());

  const update = (list: string[], value: string) => list.map((existing, position) => (position === index ? value : existing));

  const send = async () => {
    const answer: FinishSentenceAnswer = {
      mine: mine.map((value) => value.trim()),
      guesses: guesses.map((value) => value.trim()),
    };
    try {
      await submitAnswer.mutateAsync({ sessionId, answer });
      confirmHaptic();
    } catch {
      // The friendly message is shown from mutation state.
    }
  };

  if (!question) {
    return null;
  }

  return (
    <View style={styles.play}>
      <ProgressDots accent={details.accent} count={questions.length} current={index} />

      <Animated.View entering={FadeInRight} exiting={FadeOutLeft} key={question.id} style={styles.question}>
        <Card style={styles.promptCard}>
          <AppText align="center" color="textSecondary" variant="overline">
            {`Sentence ${index + 1} of ${questions.length}`}
          </AppText>
          <AppText align="center" variant="headline">
            {`${question.prompt}…`}
          </AppText>
        </Card>

        <TextField
          label="How you'd finish it"
          maxLength={FINISH_SENTENCE_ANSWER_MAX}
          onChangeText={(text) => setMine(update(mine, text))}
          placeholder="…"
          testID="sentence-mine"
          value={mine[index]}
        />
        <TextField
          label={`How ${partnerName} would finish it`}
          maxLength={FINISH_SENTENCE_ANSWER_MAX}
          onChangeText={(text) => setGuesses(update(guesses, text))}
          placeholder="Your best guess"
          testID="sentence-guess"
          value={guesses[index]}
        />
      </Animated.View>

      {submitAnswer.friendlyError ? <InlineMessage message={submitAnswer.friendlyError} tone="danger" /> : null}

      <View style={styles.actions}>
        {index > 0 ? (
          <Button onPress={() => setIndex(index - 1)} size="md" style={styles.backAction} title="Back" variant="ghost" />
        ) : null}
        <Button
          disabled={!isComplete}
          icon={isLast ? "paper-plane-outline" : undefined}
          iconRight={isLast ? undefined : "arrow-forward"}
          loading={submitAnswer.isPending}
          onPress={() => (isLast ? void send() : setIndex(index + 1))}
          style={styles.nextAction}
          testID="sentence-next"
          title={isLast ? "Send my sentences" : "Next"}
        />
      </View>
    </View>
  );
}

function RatingPicker({
  value,
  onChange,
  disabled,
  testIDPrefix,
}: {
  value: SentenceRating | null;
  onChange: (rating: SentenceRating) => void;
  disabled: boolean;
  testIDPrefix: string;
}) {
  return (
    <View style={styles.ratingRow}>
      {SENTENCE_RATING_LABELS.map((label, rating) => {
        const selected = value === rating;
        return (
          <Pressable
            accessibilityLabel={label}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            key={label}
            onPress={() => {
              selectionHaptic();
              onChange(rating as SentenceRating);
            }}
            style={[styles.ratingChip, selected ? styles.ratingChipSelected : null]}
            testID={`${testIDPrefix}-${rating}`}
          >
            <AppText maxFontSizeMultiplier={1.1}>{RATING_EMOJIS[rating]}</AppText>
            <AppText color={selected ? "textPrimary" : "textSecondary"} variant="caption">
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function RoundResult({
  session,
  answers,
  userId,
  partnerName,
  onPlayAgain,
  isStartingAgain,
}: {
  session: FinishSentenceSession;
  answers: GameAnswers<FinishSentenceAnswer>;
  userId: string;
  partnerName: string;
  onPlayAgain: () => void;
  isStartingAgain: boolean;
}) {
  const rate = useRateFinishSentence();
  const { phase, isFresh } = useRevealOnce(session.id, true);
  const { questions, ratings } = session.state;
  const myGivenRatings = ratings[userId];
  const partnerRatingsOfMe = Object.entries(ratings).find(([raterId]) => raterId !== userId)?.[1];
  const [draft, setDraft] = useState<(SentenceRating | null)[]>(() => questions.map(() => null));
  const hasRated = Boolean(myGivenRatings);
  const myScore = scoreSentenceGuesses(partnerRatingsOfMe);
  const theirScore = scoreSentenceGuesses(myGivenRatings);
  const maxScore = questions.length * 2;

  if (phase === "checking") {
    return null;
  }

  const sendRatings = async () => {
    if (draft.some((rating) => rating === null)) {
      return;
    }
    try {
      await rate.mutateAsync({ sessionId: session.id, ratings: draft as SentenceRating[] });
      confirmHaptic();
    } catch {
      // The friendly message is shown from mutation state.
    }
  };

  return (
    <View style={styles.result}>
      <Card style={styles.scoreCard}>
        <View style={styles.scores}>
          <View style={styles.score}>
            {myScore === null ? (
              <AppText variant="title">…</AppText>
            ) : (
              <RollingNumber color="primaryStrong" value={myScore} variant="title" />
            )}
            <AppText align="center" color="textSecondary" variant="caption">
              {myScore === null ? `Waiting for ${partnerName} to rate you` : `Your guesses, out of ${maxScore}`}
            </AppText>
          </View>
          <View style={styles.scoreDivider} />
          <View style={styles.score}>
            {theirScore === null ? (
              <AppText variant="title">?</AppText>
            ) : (
              <RollingNumber color="primaryStrong" value={theirScore} variant="title" />
            )}
            <AppText align="center" color="textSecondary" variant="caption">
              {theirScore === null ? `Rate ${partnerName}'s guesses below` : `${partnerName}'s guesses, out of ${maxScore}`}
            </AppText>
          </View>
        </View>
        <EmojiBurst emojis={BURST_EMOJIS} spread="around" trigger={isFresh && (myScore ?? 0) > 0 ? 1 : 0} />
      </Card>

      {questions.map((question, position) => {
        const myAnswer = answers.mine?.mine[position] ?? "—";
        const partnerGuess = answers.partner?.guesses[position] ?? "—";
        const partnerAnswer = answers.partner?.mine[position] ?? "—";
        const myGuess = answers.mine?.guesses[position] ?? "—";
        const shownRating = myGivenRatings?.[position] ?? draft[position] ?? null;
        const ratingOfMe = partnerRatingsOfMe?.[position];
        return (
          <Card key={question.id} padding="md" style={styles.resultCard}>
            <AppText variant="label">{`${question.prompt}…`}</AppText>

            <View style={styles.resultSide}>
              <AppText color="textTertiary" variant="overline">
                About you
              </AppText>
              <AppText variant="bodyStrong">{myAnswer}</AppText>
              <AppText color="textSecondary" variant="caption">{`${partnerName} guessed: ${partnerGuess}`}</AppText>
              <RatingPicker
                disabled={hasRated || rate.isPending}
                onChange={(rating) => setDraft(draft.map((existing, index) => (index === position ? rating : existing)))}
                testIDPrefix={`sentence-rate-${position}`}
                value={shownRating}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.resultSide}>
              <AppText color="textTertiary" variant="overline">
                {`About ${partnerName}`}
              </AppText>
              <AppText variant="bodyStrong">{partnerAnswer}</AppText>
              <AppText color="textSecondary" variant="caption">
                {ratingOfMe === undefined
                  ? `You guessed: ${myGuess}`
                  : `You guessed: ${myGuess}  ${RATING_EMOJIS[ratingOfMe] ?? ""} ${SENTENCE_RATING_LABELS[ratingOfMe] ?? ""}`}
              </AppText>
            </View>
          </Card>
        );
      })}

      {rate.friendlyError ? <InlineMessage message={rate.friendlyError} tone="danger" /> : null}

      {hasRated ? (
        <Button loading={isStartingAgain} onPress={onPlayAgain} testID="sentence-again" title="Play another round" />
      ) : (
        <Button
          disabled={draft.some((rating) => rating === null)}
          icon="checkmark-done-outline"
          loading={rate.isPending}
          onPress={() => void sendRatings()}
          testID="sentence-send-ratings"
          title={`Send my ratings to ${partnerName}`}
        />
      )}
    </View>
  );
}

type FinishSentenceGameProps = {
  session: FinishSentenceSession;
  answers: GameAnswers<FinishSentenceAnswer>;
  userId: string;
  partnerName: string;
  onPlayAgain: () => void;
  isStartingAgain: boolean;
};

export function FinishSentenceGame({ session, answers, userId, partnerName, onPlayAgain, isStartingAgain }: FinishSentenceGameProps) {
  if (session.status === "finished") {
    return (
      <RoundResult
        answers={answers}
        isStartingAgain={isStartingAgain}
        onPlayAgain={onPlayAgain}
        partnerName={partnerName}
        session={session}
        userId={userId}
      />
    );
  }

  if (session.submittedUserIds.includes(userId)) {
    return (
      <Entrance>
        <WaitingForPartner
          emoji={details.emoji}
          message={`Once ${partnerName} finishes theirs, you'll each rate how close the other got.`}
          title="Your sentences are in"
        />
      </Entrance>
    );
  }

  return <AnswerRound partnerName={partnerName} questions={session.state.questions} sessionId={session.id} />;
}

const styles = StyleSheet.create({
  play: {
    gap: spacing.lg,
  },
  question: {
    gap: spacing.md,
  },
  promptCard: {
    gap: spacing.sm,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  backAction: {
    flex: 1,
  },
  nextAction: {
    flex: 2,
  },
  result: {
    gap: spacing.md,
  },
  scoreCard: {
    alignItems: "center",
    gap: spacing.sm,
    overflow: "visible",
  },
  scores: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.lg,
  },
  score: {
    alignItems: "center",
    flex: 1,
    gap: 2,
  },
  scoreDivider: {
    backgroundColor: colors.border,
    height: 48,
    width: StyleSheet.hairlineWidth,
  },
  resultCard: {
    gap: spacing.md,
  },
  resultSide: {
    gap: spacing.xs,
  },
  divider: {
    backgroundColor: colors.border,
    height: StyleSheet.hairlineWidth,
  },
  ratingRow: {
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  ratingChip: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: "transparent",
    borderRadius: radii.md,
    borderWidth: 1.5,
    flex: 1,
    gap: 2,
    minHeight: 52,
    justifyContent: "center",
    paddingVertical: spacing.xs,
  },
  ratingChipSelected: {
    backgroundColor: details.tint,
    borderColor: details.accent,
  },
});
