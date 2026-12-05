import { useEffect, useRef, useState } from "react";
import { Keyboard, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";

import { Entrance, popIn, useShake } from "@/components/motion";
import { AppText, Badge, Button, Card, Icon, IconButton, InlineMessage, TextField } from "@/components/ui";
import { ChoiceCard } from "@/features/games/components/ChoiceCard";
import { DoodleReplay } from "@/features/games/components/DoodleReplay";
import { GameOverBanner } from "@/features/games/components/GameOverBanner";
import { WaitingForPartner } from "@/features/games/components/WaitingForPartner";
import { GAME_DETAILS } from "@/features/games/constants";
import { useCountdown } from "@/features/games/hooks/useCountdown";
import { useExpireDoodleRound, useOpenDoodleRound, useSubmitDoodleGuess } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import type { DoodleAnswer, DoodleSession, GameAnswers } from "@/features/games/types";
import { celebrateHaptic, rejectHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.doodle_guess;
const WIN_EMOJIS = ["🎉", "✏️", "✨", "💗"];

function WordBlanks({ pattern }: { pattern: string }) {
  const letterCount = pattern.replace(/[^_]/g, "").length;

  return (
    <View accessibilityLabel={`${letterCount} letters`} accessible style={styles.blanks}>
      {pattern.split("").map((character, index) =>
        character === "_" ? (
          <View key={index} style={styles.blank} />
        ) : character === " " ? (
          <View key={index} style={styles.blankGap} />
        ) : (
          <AppText color="textSecondary" key={index} variant="label">
            {character}
          </AppText>
        )
      )}
    </View>
  );
}

function GuessChips({ guesses }: { guesses: DoodleSession["state"]["guesses"] }) {
  if (guesses.length === 0) {
    return null;
  }

  return (
    <View style={styles.guesses}>
      {guesses.map((guess, index) => (
        <Animated.View
          entering={popIn()}
          key={`${index}-${guess.text}`}
          style={[styles.guessChip, guess.correct ? styles.guessChipCorrect : null]}
        >
          <Icon
            color={guess.correct ? "success" : "textTertiary"}
            name={guess.correct ? "checkmark-circle" : "close-circle-outline"}
            size={15}
          />
          <AppText color={guess.correct ? "success" : "textSecondary"} variant="label">
            {guess.text}
          </AppText>
        </Animated.View>
      ))}
    </View>
  );
}

/** Starts the guess timer when the guesser opens a timed round, and ends the round when it runs out. */
function useDoodleGuessTimer(session: DoodleSession, isGuesser: boolean) {
  const { mutate: openRound } = useOpenDoodleRound();
  const { mutate: expireRound, isPending: isExpiring } = useExpireDoodleRound();
  const openedRef = useRef(false);
  const { guess_seconds: guessSeconds, guess_deadline: guessDeadline } = session.state;
  const isActive = session.status === "active";
  const deadlineMs = guessDeadline ? Date.parse(guessDeadline) : null;
  const secondsLeft = useCountdown(isActive ? deadlineMs : null);

  useEffect(() => {
    if (!isGuesser || !isActive || !guessSeconds || guessDeadline || openedRef.current) {
      return;
    }
    openedRef.current = true;
    openRound(session.id);
  }, [guessDeadline, guessSeconds, isActive, isGuesser, openRound, session.id]);

  // Either phone can end it once time is up; the server checks the clock.
  useEffect(() => {
    if (secondsLeft !== 0 || !isActive || isExpiring) {
      return;
    }
    const timer = setTimeout(() => expireRound(session.id), 1200);
    return () => clearTimeout(timer);
  }, [expireRound, isActive, isExpiring, secondsLeft, session.id]);

  return { secondsLeft, timed: Boolean(guessSeconds) };
}

/** Sits in the screen's footer, so it rides above the keyboard while the drawing stays in view. */
export function DoodleGuessForm({ session }: { session: DoodleSession }) {
  const sessionId = session.id;
  const submitGuess = useSubmitDoodleGuess();
  const { shakeStyle, shake } = useShake();
  const [guess, setGuess] = useState("");
  const choices = session.state.choices;
  const tried = new Set(session.state.guesses.map((item) => item.text.toLowerCase()));

  const handleGuess = async (value: string = guess) => {
    if (!value.trim()) {
      return;
    }

    try {
      const result = await submitGuess.mutateAsync({ sessionId, guess: value });
      setGuess("");
      if (result.isCorrect) {
        Keyboard.dismiss();
        celebrateHaptic();
      } else {
        rejectHaptic();
        shake();
        if (result.finished) {
          Keyboard.dismiss();
        }
      }
    } catch {
      // The friendly message is shown from mutation state.
    }
  };

  if (choices && choices.length > 0) {
    return (
      <Animated.View style={[styles.guessForm, shakeStyle]}>
        {submitGuess.friendlyError ? <InlineMessage message={submitGuess.friendlyError} tone="danger" /> : null}
        <View style={styles.choiceGrid}>
          {choices.map((choice, index) => (
            <View key={choice} style={styles.choiceCell}>
              <ChoiceCard
                accent={details.accent}
                label={choice}
                onPress={() => {
                  if (submitGuess.isPending || tried.has(choice)) {
                    return;
                  }
                  selectionHaptic();
                  void handleGuess(choice);
                }}
                selected={false}
                size="compact"
                testID={`doodle-choice-${index}`}
                tint={details.tint}
              />
            </View>
          ))}
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.guessForm, shakeStyle]}>
      {submitGuess.friendlyError ? <InlineMessage message={submitGuess.friendlyError} tone="danger" /> : null}
      <View style={styles.guessRow}>
        <TextField
          accessibilityLabel="Your guess"
          autoCapitalize="none"
          autoCorrect={false}
          containerStyle={styles.guessInput}
          editable={!submitGuess.isPending}
          label="Your guess"
          maxLength={40}
          onChangeText={setGuess}
          onSubmitEditing={() => void handleGuess()}
          placeholder="Type a word..."
          returnKeyType="send"
          testID="doodle-guess-input"
          value={guess}
        />
        <Button
          disabled={!guess.trim()}
          loading={submitGuess.isPending}
          onPress={() => void handleGuess()}
          size="md"
          style={styles.guessButton}
          testID="doodle-guess-submit"
          title="Guess"
        />
      </View>
    </Animated.View>
  );
}

type DoodleGameProps = {
  session: DoodleSession;
  answers: GameAnswers<DoodleAnswer>;
  userId: string;
  partnerName: string;
  onDrawAgain: () => void;
};

export function DoodleGame({ session, answers, userId, partnerName, onDrawAgain }: DoodleGameProps) {
  const [playKey, setPlayKey] = useState(0);
  const isDrawer = session.createdBy === userId;
  const isActive = session.status === "active";
  const reveal = useRevealOnce(session.id, session.status === "finished");
  const { state } = session;
  const guessesLeft = Math.max(state.max_guesses - state.guesses.length, 0);
  const word = state.result?.word ?? answers.mine?.word ?? answers.partner?.word ?? null;
  const drawerName = isDrawer ? "You" : partnerName;
  const { secondsLeft, timed } = useDoodleGuessTimer(session, !isDrawer);
  const timedOut = state.result?.timed_out === true;
  const howToGuess = state.choices ? "one pick from four" : `${state.max_guesses} tries`;

  const outcome = timedOut
    ? {
        emoji: "⏱️",
        title: isDrawer ? `Time ran out for ${partnerName}` : "Time ran out",
        celebrate: false,
      }
    : state.result?.guessed
    ? {
        emoji: "🎉",
        title: isDrawer ? `${partnerName} guessed it!` : "You guessed it!",
        celebrate: true,
      }
    : {
        emoji: "🫣",
        title: isDrawer ? `${partnerName} couldn't quite get it` : "So close!",
        celebrate: false,
      };

  return (
    <View style={styles.container}>
      {isActive && isDrawer ? (
        <Entrance>
          <WaitingForPartner
            emoji={details.emoji}
            message={`They get ${howToGuess}${timed ? ` and ${state.guess_seconds} seconds` : ""}.${word ? ` Your word is "${word}".` : ""}`}
            title={`Waiting for ${partnerName} to guess`}
          />
        </Entrance>
      ) : null}

      {isActive && !isDrawer ? (
        <Card style={styles.promptCard}>
          <AppText align="center" variant="subtitle">
            {`What did ${partnerName} draw?`}
          </AppText>
          <WordBlanks pattern={state.word_pattern} />
          <View style={styles.statusRow}>
            <AppText align="center" color="textSecondary" variant="caption">
              {state.choices ? "Pick the right word. One try." : guessesLeft === 1 ? "Last try" : `${guessesLeft} tries left`}
            </AppText>
            {timed && secondsLeft !== null ? (
              <Badge
                icon="timer-outline"
                label={secondsLeft === 0 ? "Time's up" : `${secondsLeft}s`}
                tone={secondsLeft <= 10 ? "danger" : "warning"}
              />
            ) : null}
          </View>
        </Card>
      ) : null}

      {!isActive && reveal.phase !== "checking" ? (
        <GameOverBanner
          actionLabel={isDrawer ? "Draw another one" : `Draw one for ${partnerName}`}
          burstEmojis={WIN_EMOJIS}
          celebrate={outcome.celebrate && reveal.isFresh}
          emoji={session.status === "cancelled" ? "🌙" : outcome.emoji}
          message={word ? `The word was "${word}".` : undefined}
          onAction={onDrawAgain}
          title={session.status === "cancelled" ? "This doodle was put away" : outcome.title}
        />
      ) : null}

      <View style={styles.replay}>
        <DoodleReplay
          accessibilityLabel={isDrawer ? "Your doodle" : `${partnerName}'s doodle`}
          playKey={playKey}
          strokes={state.strokes}
        />
        <View style={styles.replayFooter}>
          <AppText color="textTertiary" variant="caption">
            {state.draw_seconds ? `Drawn by ${drawerName} in ${state.draw_seconds} seconds` : `Drawn by ${drawerName}`}
          </AppText>
          <IconButton
            accessibilityLabel="Replay the drawing"
            icon="refresh"
            iconSize={18}
            onPress={() => setPlayKey((key) => key + 1)}
            size={36}
            variant="tonal"
          />
        </View>
      </View>

      <GuessChips guesses={state.guesses} />
    </View>
  );
}

/** Whether this partner should see the guess form under the doodle. */
export function isDoodleGuesser(session: DoodleSession, userId: string): boolean {
  return session.status === "active" && session.createdBy !== userId;
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  promptCard: {
    alignItems: "center",
    gap: spacing.md,
  },
  blanks: {
    alignItems: "flex-end",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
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
  replay: {
    gap: spacing.sm,
  },
  replayFooter: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  guesses: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  guessChip: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    flexDirection: "row",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  guessChipCorrect: {
    backgroundColor: colors.successSoft,
  },
  guessForm: {
    gap: spacing.sm,
  },
  guessRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    gap: spacing.sm,
  },
  guessInput: {
    flex: 1,
  },
  guessButton: {
    minWidth: 96,
  },
  statusRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  choiceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  choiceCell: {
    flexBasis: "47%",
    flexGrow: 1,
  },
});
