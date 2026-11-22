import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";

import { EmojiBurst, Entrance, FlipReveal, RollingNumber } from "@/components/motion";
import { AppText, Button, Card, Icon, InlineMessage } from "@/components/ui";
import { ChoiceCard } from "@/features/games/components/ChoiceCard";
import { ProgressDots } from "@/features/games/components/ProgressDots";
import { WaitingForPartner } from "@/features/games/components/WaitingForPartner";
import { GAME_DETAILS } from "@/features/games/constants";
import { useSubmitGameAnswer } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { summarizeGuessMyAnswer, type GuessMyAnswerRow } from "@/features/games/logic";
import type {
  GameAnswers,
  GuessMyAnswerAnswer,
  GuessMyAnswerQuestion,
  GuessMyAnswerSession,
} from "@/features/games/types";
import { confirmHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const FLIP_STAGGER_MS = 160;
const details = GAME_DETAILS.guess_my_answer;
const BURST_EMOJIS = ["💭", "💗", "✨"];

function OptionList({
  options,
  selected,
  onSelect,
  testIDPrefix,
}: {
  options: string[];
  selected: number | null;
  onSelect: (index: number) => void;
  testIDPrefix: string;
}) {
  return (
    <View style={styles.options}>
      {options.map((option, index) => (
        <ChoiceCard
          accent={details.accent}
          key={option}
          label={option}
          onPress={() => {
            selectionHaptic();
            onSelect(index);
          }}
          selected={selected === index}
          size="compact"
          testID={`${testIDPrefix}-${index}`}
          tint={details.tint}
        />
      ))}
    </View>
  );
}

function AnswerRound({
  questions,
  sessionId,
  partnerName,
}: {
  questions: GuessMyAnswerQuestion[];
  sessionId: string;
  partnerName: string;
}) {
  const submitAnswer = useSubmitGameAnswer();
  const [mine, setMine] = useState<(number | null)[]>(() => questions.map(() => null));
  const [guesses, setGuesses] = useState<(number | null)[]>(() => questions.map(() => null));
  const [index, setIndex] = useState(0);
  const question = questions[index];
  const isLast = index === questions.length - 1;
  const isComplete = mine[index] !== null && guesses[index] !== null;

  const update = (list: (number | null)[], value: number) =>
    list.map((existing, position) => (position === index ? value : existing));

  const send = async () => {
    const answer: GuessMyAnswerAnswer = {
      mine: mine.map((value) => value ?? -1),
      guesses: guesses.map((value) => value ?? -1),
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
            {`Question ${index + 1} of ${questions.length}`}
          </AppText>
          <AppText align="center" variant="headline">
            {question.prompt}
          </AppText>
        </Card>

        <View style={styles.step}>
          <AppText variant="label">For you</AppText>
          <OptionList
            onSelect={(value) => setMine(update(mine, value))}
            options={question.options}
            selected={mine[index]}
            testIDPrefix="guess-mine"
          />
        </View>

        <View style={styles.step}>
          <AppText variant="label">{`Your guess for ${partnerName}`}</AppText>
          <OptionList
            onSelect={(value) => setGuesses(update(guesses, value))}
            options={question.options}
            selected={guesses[index]}
            testIDPrefix="guess-partner"
          />
        </View>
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
          testID="guess-next"
          title={isLast ? "Send my answers" : "Next"}
        />
      </View>
    </View>
  );
}

function GuessLine({ label, guess, knew }: { label: string; guess: string | null; knew: boolean }) {
  return (
    <View style={styles.guessLine}>
      <Icon color={knew ? "success" : "textTertiary"} name={knew ? "checkmark-circle" : "close-circle-outline"} size={16} />
      <AppText color="textSecondary" style={styles.guessText} variant="caption">
        {`${label} guessed ${guess ?? "—"}`}
      </AppText>
    </View>
  );
}

function ResultRow({ row, partnerName, revealed, delay }: { row: GuessMyAnswerRow; partnerName: string; revealed: boolean; delay: number }) {
  const option = (value: number | null) => (value === null ? null : (row.question.options[value] ?? null));

  return (
    <FlipReveal
      back={
        <Card padding="md" style={styles.resultCard}>
          <AppText variant="label">{row.question.prompt}</AppText>
          <View style={styles.resultSide}>
            <AppText color="textTertiary" variant="overline">
              {partnerName}
            </AppText>
            <AppText variant="bodyStrong">{option(row.partnerAnswer) ?? "—"}</AppText>
            <GuessLine guess={option(row.myGuess)} knew={row.iKnew} label="You" />
          </View>
          <View style={styles.divider} />
          <View style={styles.resultSide}>
            <AppText color="textTertiary" variant="overline">
              You
            </AppText>
            <AppText variant="bodyStrong">{option(row.myAnswer) ?? "—"}</AppText>
            <GuessLine guess={option(row.partnerGuess)} knew={row.theyKnew} label={partnerName} />
          </View>
        </Card>
      }
      delay={delay}
      front={
        <Card padding="md" style={styles.resultFront} variant="muted">
          <AppText align="center" style={styles.frontEmoji}>
            {details.emoji}
          </AppText>
          <AppText align="center" color="textSecondary" variant="caption">
            {row.question.prompt}
          </AppText>
        </Card>
      }
      revealed={revealed}
    />
  );
}

function RoundResult({
  session,
  answers,
  partnerName,
  onPlayAgain,
  isStartingAgain,
}: {
  session: GuessMyAnswerSession;
  answers: GameAnswers<GuessMyAnswerAnswer>;
  partnerName: string;
  onPlayAgain: () => void;
  isStartingAgain: boolean;
}) {
  const { phase, isFresh } = useRevealOnce(session.id, true);
  const rows = summarizeGuessMyAnswer(session.state.questions, answers.mine, answers.partner);
  const iKnew = rows.filter((row) => row.iKnew).length;
  const theyKnew = rows.filter((row) => row.theyKnew).length;
  const revealed = phase === "shown";

  if (phase === "checking") {
    return null;
  }

  return (
    <View style={styles.result}>
      <Card style={styles.scoreCard}>
        <View style={styles.scores}>
          <View style={styles.score}>
            {revealed ? <RollingNumber color="primaryStrong" value={iKnew} variant="title" /> : <AppText variant="title">?</AppText>}
            <AppText align="center" color="textSecondary" variant="caption">
              {`You knew ${partnerName}`}
            </AppText>
          </View>
          <View style={styles.scoreDivider} />
          <View style={styles.score}>
            {revealed ? <RollingNumber color="primaryStrong" value={theyKnew} variant="title" /> : <AppText variant="title">?</AppText>}
            <AppText align="center" color="textSecondary" variant="caption">
              {`${partnerName} knew you`}
            </AppText>
          </View>
        </View>
        <AppText align="center" color="textTertiary" variant="caption">
          {`Out of ${rows.length} each`}
        </AppText>
        <EmojiBurst
          emojis={BURST_EMOJIS}
          spread="around"
          trigger={revealed && isFresh && iKnew + theyKnew > 0 ? 1 : 0}
        />
      </Card>

      {rows.map((row, position) => (
        <ResultRow
          delay={position * FLIP_STAGGER_MS}
          key={row.question.id}
          partnerName={partnerName}
          revealed={revealed}
          row={row}
        />
      ))}

      <Button loading={isStartingAgain} onPress={onPlayAgain} title="Play another round" />
    </View>
  );
}

type GuessMyAnswerGameProps = {
  session: GuessMyAnswerSession;
  answers: GameAnswers<GuessMyAnswerAnswer>;
  userId: string;
  partnerName: string;
  onPlayAgain: () => void;
  isStartingAgain: boolean;
};

export function GuessMyAnswerGame({ session, answers, userId, partnerName, onPlayAgain, isStartingAgain }: GuessMyAnswerGameProps) {
  if (session.status === "finished") {
    return (
      <RoundResult
        answers={answers}
        isStartingAgain={isStartingAgain}
        onPlayAgain={onPlayAgain}
        partnerName={partnerName}
        session={session}
      />
    );
  }

  if (session.submittedUserIds.includes(userId)) {
    return (
      <Entrance>
        <WaitingForPartner
          emoji={details.emoji}
          message={`You'll both see who knew whom once ${partnerName} plays.`}
          title="Your answers are in"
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
    gap: spacing.lg,
  },
  promptCard: {
    gap: spacing.sm,
  },
  step: {
    gap: spacing.sm,
  },
  options: {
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
  resultFront: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 96,
  },
  frontEmoji: {
    fontSize: 24,
    lineHeight: 30,
  },
  resultSide: {
    gap: 2,
  },
  divider: {
    backgroundColor: colors.border,
    height: StyleSheet.hairlineWidth,
  },
  guessLine: {
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    flexDirection: "row",
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  guessText: {
    flexShrink: 1,
  },
});
