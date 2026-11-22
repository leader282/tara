import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";

import { EmojiBurst, Entrance, FlipReveal, RollingNumber } from "@/components/motion";
import { AppText, Button, Card, InlineMessage } from "@/components/ui";
import { ChoiceCard } from "@/features/games/components/ChoiceCard";
import { ProgressDots } from "@/features/games/components/ProgressDots";
import { WaitingForPartner } from "@/features/games/components/WaitingForPartner";
import { GAME_DETAILS } from "@/features/games/constants";
import { useSubmitGameAnswer } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { getThisOrThatOption, summarizeThisOrThat, type ThisOrThatRow } from "@/features/games/logic";
import type {
  GameAnswers,
  ThisOrThatAnswer,
  ThisOrThatPick,
  ThisOrThatQuestion,
  ThisOrThatSession,
} from "@/features/games/types";
import { confirmHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const ADVANCE_DELAY_MS = 260;
const FLIP_STAGGER_MS = 160;
const details = GAME_DETAILS.this_or_that;
const BURST_EMOJIS = ["✨", "💞", details.emoji];

function PickRound({ questions, sessionId }: { questions: ThisOrThatQuestion[]; sessionId: string }) {
  const submitAnswer = useSubmitGameAnswer();
  const [picks, setPicks] = useState<(ThisOrThatPick | null)[]>(() => questions.map(() => null));
  const [index, setIndex] = useState(0);
  const question = questions[index];
  const isReview = index >= questions.length;

  const choose = (pick: ThisOrThatPick) => {
    selectionHaptic();
    const nextPicks = picks.map((existing, position) => (position === index ? pick : existing));
    setPicks(nextPicks);
    setTimeout(() => setIndex((current) => (current === index ? current + 1 : current)), ADVANCE_DELAY_MS);
  };

  const send = async () => {
    const completePicks = picks.filter((pick): pick is ThisOrThatPick => pick !== null);
    if (completePicks.length !== questions.length) {
      return;
    }
    try {
      await submitAnswer.mutateAsync({ sessionId, answer: { picks: completePicks } });
      confirmHaptic();
    } catch {
      // The friendly message is shown from mutation state.
    }
  };

  return (
    <View style={styles.play}>
      <ProgressDots accent={details.accent} count={questions.length} current={index} />

      {isReview ? (
        <Animated.View entering={FadeInRight} key="review" style={styles.review}>
          <Card style={styles.reviewCard}>
            <AppText align="center" variant="subtitle">
              Your picks
            </AppText>
            {questions.map((item, position) => {
              const pick = picks[position];
              const option = pick ? getThisOrThatOption(item, pick) : null;
              return (
                <View key={item.id} style={styles.reviewRow}>
                  <AppText color="textSecondary" style={styles.reviewQuestion} variant="caption">
                    {item.a} or {item.b}
                  </AppText>
                  <AppText variant="label">{option ? `${option.emoji ?? ""} ${option.label}`.trim() : "—"}</AppText>
                </View>
              );
            })}
          </Card>
          {submitAnswer.friendlyError ? <InlineMessage message={submitAnswer.friendlyError} tone="danger" /> : null}
          <Button
            icon="paper-plane-outline"
            loading={submitAnswer.isPending}
            onPress={() => void send()}
            testID="this-or-that-send"
            title="Send my picks"
          />
          <Button onPress={() => setIndex(questions.length - 1)} size="md" title="Change my last pick" variant="ghost" />
        </Animated.View>
      ) : question ? (
        <Animated.View entering={FadeInRight} exiting={FadeOutLeft} key={question.id} style={styles.question}>
          <AppText align="center" color="textSecondary" variant="overline">
            {`Question ${index + 1} of ${questions.length}`}
          </AppText>
          <View style={styles.choices}>
            <ChoiceCard
              accent={details.accent}
              emoji={question.a_emoji}
              label={question.a}
              onPress={() => choose("a")}
              selected={picks[index] === "a"}
              style={styles.choice}
              testID="this-or-that-a"
              tint={details.tint}
            />
            <View style={styles.or}>
              <AppText color="textTertiary" variant="overline">
                or
              </AppText>
            </View>
            <ChoiceCard
              accent={details.accent}
              emoji={question.b_emoji}
              label={question.b}
              onPress={() => choose("b")}
              selected={picks[index] === "b"}
              style={styles.choice}
              testID="this-or-that-b"
              tint={details.tint}
            />
          </View>
          {index > 0 ? (
            <Button onPress={() => setIndex(index - 1)} size="md" title="Back" variant="ghost" />
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

function PickChip({ label, emoji, highlight }: { label: string; emoji?: string; highlight: boolean }) {
  return (
    <View style={[styles.chip, highlight ? { backgroundColor: details.tint } : null]}>
      <AppText style={styles.chipEmoji}>{emoji ?? "•"}</AppText>
      <AppText numberOfLines={2} style={styles.chipLabel} variant="label">
        {label}
      </AppText>
    </View>
  );
}

function ResultRow({ row, partnerName, revealed, delay }: { row: ThisOrThatRow; partnerName: string; revealed: boolean; delay: number }) {
  const mine = row.myPick ? getThisOrThatOption(row.question, row.myPick) : null;
  const theirs = row.partnerPick ? getThisOrThatOption(row.question, row.partnerPick) : null;

  return (
    <FlipReveal
      back={
        <Card padding="md" style={[styles.resultCard, row.matched ? styles.resultMatched : null]}>
          <View style={styles.resultHeader}>
            <AppText color="textSecondary" variant="caption">
              {row.question.a} or {row.question.b}
            </AppText>
            {row.matched ? (
              <AppText color="success" variant="label">
                Match ✨
              </AppText>
            ) : null}
          </View>
          <View style={styles.resultPicks}>
            <View style={styles.resultSide}>
              <AppText color="textTertiary" variant="overline">
                You
              </AppText>
              <PickChip emoji={mine?.emoji} highlight={row.matched} label={mine?.label ?? "—"} />
            </View>
            <View style={styles.resultSide}>
              <AppText color="textTertiary" numberOfLines={1} variant="overline">
                {partnerName}
              </AppText>
              <PickChip emoji={theirs?.emoji} highlight={row.matched} label={theirs?.label ?? "—"} />
            </View>
          </View>
        </Card>
      }
      delay={delay}
      front={
        <Card padding="md" style={[styles.resultCard, styles.resultFront]} variant="muted">
          <AppText align="center" style={styles.frontEmoji}>
            {details.emoji}
          </AppText>
          <AppText align="center" color="textSecondary" variant="caption">
            {row.question.a} or {row.question.b}
          </AppText>
        </Card>
      }
      revealed={revealed}
    />
  );
}

function matchLine(matches: number, total: number): string {
  if (matches === total) {
    return "Completely in sync.";
  }
  if (matches * 2 >= total) {
    return "More alike than not.";
  }
  return matches === 0 ? "Opposites, the fun kind." : "Plenty to talk about.";
}

function RoundResult({
  session,
  answers,
  partnerName,
  onPlayAgain,
  isStartingAgain,
}: {
  session: ThisOrThatSession;
  answers: GameAnswers<ThisOrThatAnswer>;
  partnerName: string;
  onPlayAgain: () => void;
  isStartingAgain: boolean;
}) {
  const { phase, isFresh } = useRevealOnce(session.id, true);
  const rows = summarizeThisOrThat(session.state.questions, answers.mine, answers.partner);
  const matches = rows.filter((row) => row.matched).length;
  const revealed = phase === "shown";

  if (phase === "checking") {
    return null;
  }

  return (
    <View style={styles.result}>
      <Card style={styles.scoreCard}>
        <View style={styles.scoreLine}>
          {revealed ? (
            <RollingNumber color="primaryStrong" value={matches} variant="display" />
          ) : (
            <AppText color="primaryStrong" variant="display">
              ?
            </AppText>
          )}
          <AppText color="textSecondary" variant="subtitle">
            {`of ${rows.length} matched`}
          </AppText>
        </View>
        <AppText align="center" color="textSecondary" variant="bodyMuted">
          {revealed ? matchLine(matches, rows.length) : "Revealing your picks..."}
        </AppText>
        <EmojiBurst
          emojis={BURST_EMOJIS}
          spread="around"
          trigger={revealed && isFresh && matches > 0 ? 1 : 0}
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

type ThisOrThatGameProps = {
  session: ThisOrThatSession;
  answers: GameAnswers<ThisOrThatAnswer>;
  userId: string;
  partnerName: string;
  onPlayAgain: () => void;
  isStartingAgain: boolean;
};

export function ThisOrThatGame({ session, answers, userId, partnerName, onPlayAgain, isStartingAgain }: ThisOrThatGameProps) {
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
          message={`Both sets of picks are revealed once ${partnerName} plays. No rush.`}
          title="Your picks are in"
        />
      </Entrance>
    );
  }

  return <PickRound questions={session.state.questions} sessionId={session.id} />;
}

const styles = StyleSheet.create({
  play: {
    gap: spacing.xl,
  },
  question: {
    gap: spacing.lg,
  },
  choices: {
    alignItems: "stretch",
    flexDirection: "row",
    gap: spacing.sm,
  },
  choice: {
    flex: 1,
  },
  or: {
    alignItems: "center",
    justifyContent: "center",
  },
  review: {
    gap: spacing.md,
  },
  reviewCard: {
    gap: spacing.md,
  },
  reviewRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "space-between",
  },
  reviewQuestion: {
    flex: 1,
  },
  result: {
    gap: spacing.md,
  },
  scoreCard: {
    alignItems: "center",
    gap: spacing.xs,
    overflow: "visible",
  },
  scoreLine: {
    alignItems: "baseline",
    flexDirection: "row",
    gap: spacing.sm,
  },
  resultCard: {
    gap: spacing.md,
  },
  resultFront: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 112,
  },
  frontEmoji: {
    fontSize: 24,
    lineHeight: 30,
  },
  resultMatched: {
    borderColor: colors.success,
  },
  resultHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  resultPicks: {
    flexDirection: "row",
    gap: spacing.md,
  },
  resultSide: {
    flex: 1,
    gap: spacing.xs,
  },
  chip: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipEmoji: {
    fontSize: 18,
    lineHeight: 24,
  },
  chipLabel: {
    flex: 1,
  },
});
