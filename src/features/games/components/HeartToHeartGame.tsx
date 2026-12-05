import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInRight, FadeOutLeft } from "react-native-reanimated";

import { Entrance, FlipReveal } from "@/components/motion";
import { AppText, Badge, Button, Card, InlineMessage, TextField } from "@/components/ui";
import { ProgressDots } from "@/features/games/components/ProgressDots";
import { WaitingForPartner } from "@/features/games/components/WaitingForPartner";
import { HEART_TO_HEART_LEVELS } from "@/features/games/content";
import { GAME_DETAILS, HEART_TO_HEART_ANSWER_MAX } from "@/features/games/constants";
import { useSubmitGameAnswer } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import type { GameAnswers, HeartToHeartAnswer, HeartToHeartSession, PromptQuestion } from "@/features/games/types";
import { confirmHaptic } from "@/lib/haptics/haptics";
import { colors, spacing } from "@/theme/tokens";

const FLIP_STAGGER_MS = 180;
const details = GAME_DETAILS.heart_to_heart;

function AnswerRound({ questions, sessionId, partnerName }: { questions: PromptQuestion[]; sessionId: string; partnerName: string }) {
  const submitAnswer = useSubmitGameAnswer();
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ""));
  const [index, setIndex] = useState(0);
  const question = questions[index];
  const isLast = index === questions.length - 1;
  const current = answers[index]?.trim() ?? "";

  const send = async () => {
    try {
      await submitAnswer.mutateAsync({ sessionId, answer: { answers: answers.map((answer) => answer.trim()) } });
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

        <TextField
          helperText={`${partnerName} sees this once you've both answered.`}
          label="Your answer"
          maxLength={HEART_TO_HEART_ANSWER_MAX}
          multiline
          onChangeText={(text) => setAnswers(answers.map((existing, position) => (position === index ? text : existing)))}
          placeholder="Say it how you'd say it to them"
          showCount
          testID="heart-answer"
          value={answers[index]}
        />
      </Animated.View>

      {submitAnswer.friendlyError ? <InlineMessage message={submitAnswer.friendlyError} tone="danger" /> : null}

      <View style={styles.actions}>
        {index > 0 ? (
          <Button onPress={() => setIndex(index - 1)} size="md" style={styles.backAction} title="Back" variant="ghost" />
        ) : null}
        <Button
          disabled={!current}
          icon={isLast ? "paper-plane-outline" : undefined}
          iconRight={isLast ? undefined : "arrow-forward"}
          loading={submitAnswer.isPending}
          onPress={() => (isLast ? void send() : setIndex(index + 1))}
          style={styles.nextAction}
          testID="heart-next"
          title={isLast ? "Send my answers" : "Next"}
        />
      </View>
    </View>
  );
}

function AnswerPair({
  prompt,
  mine,
  partner,
  partnerName,
  revealed,
  delay,
}: {
  prompt: string;
  mine: string;
  partner: string;
  partnerName: string;
  revealed: boolean;
  delay: number;
}) {
  return (
    <FlipReveal
      back={
        <Card padding="md" style={styles.resultCard}>
          <AppText variant="label">{prompt}</AppText>
          <View style={styles.resultSide}>
            <AppText color="textTertiary" variant="overline">
              {partnerName}
            </AppText>
            <AppText variant="body">{partner || "—"}</AppText>
          </View>
          <View style={styles.divider} />
          <View style={styles.resultSide}>
            <AppText color="textTertiary" variant="overline">
              You
            </AppText>
            <AppText variant="body">{mine || "—"}</AppText>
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
            {prompt}
          </AppText>
        </Card>
      }
      revealed={revealed}
    />
  );
}

type HeartToHeartGameProps = {
  session: HeartToHeartSession;
  answers: GameAnswers<HeartToHeartAnswer>;
  userId: string;
  partnerName: string;
  onPlayAgain: () => void;
  isStartingAgain: boolean;
};

export function HeartToHeartGame({ session, answers, userId, partnerName, onPlayAgain, isStartingAgain }: HeartToHeartGameProps) {
  const { phase } = useRevealOnce(session.id, session.status === "finished");
  const level = HEART_TO_HEART_LEVELS.find((option) => option.level === session.state.level);
  const levelBadge = level ? <Badge label={`${level.emoji}  ${level.title}`} tone="neutral" /> : null;

  if (session.status === "finished") {
    if (phase === "checking") {
      return null;
    }
    return (
      <View style={styles.result}>
        <View style={styles.levelRow}>{levelBadge}</View>
        {session.state.questions.map((question, position) => (
          <AnswerPair
            delay={position * FLIP_STAGGER_MS}
            key={question.id}
            mine={answers.mine?.answers[position] ?? ""}
            partner={answers.partner?.answers[position] ?? ""}
            partnerName={partnerName}
            prompt={question.prompt}
            revealed={phase === "shown"}
          />
        ))}
        <AppText align="center" color="textSecondary" variant="caption">
          {"Anything you want to talk more about? Now's a good time."}
        </AppText>
        <Button loading={isStartingAgain} onPress={onPlayAgain} testID="heart-again" title="Another round" />
      </View>
    );
  }

  if (session.submittedUserIds.includes(userId)) {
    return (
      <Entrance>
        <WaitingForPartner
          emoji={details.emoji}
          message={`You'll read each other's answers once ${partnerName} has written theirs.`}
          title="Your answers are in"
        />
      </Entrance>
    );
  }

  return (
    <View style={styles.play}>
      <View style={styles.levelRow}>{levelBadge}</View>
      <AnswerRound partnerName={partnerName} questions={session.state.questions} sessionId={session.id} />
    </View>
  );
}

const styles = StyleSheet.create({
  play: {
    gap: spacing.lg,
  },
  levelRow: {
    alignItems: "center",
  },
  question: {
    gap: spacing.lg,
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
});
