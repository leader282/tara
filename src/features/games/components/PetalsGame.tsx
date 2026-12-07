import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, ZoomOut } from "react-native-reanimated";

import { useToast } from "@/components/feedback/ToastProvider";
import { EmojiBurst, Entrance, useShake } from "@/components/motion";
import { AppText, Badge, Button, Card, TextField } from "@/components/ui";
import { GAME_DETAILS, PETALS_ALPHABET, PETALS_WORD_MAX } from "@/features/games/constants";
import { useSubmitSecretGuess } from "@/features/games/hooks/useGameActions";
import { useRevealOnce } from "@/features/games/hooks/useRevealOnce";
import { normalizePetalsWord, petalsRemaining } from "@/features/games/logic";
import type { GameAnswers, PetalsAnswer, PetalsSession } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { celebrateHaptic, rejectHaptic, tapHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.petals;
const BURST_EMOJIS = ["🌸", "🌷", "✨"];

function Flower({ remaining, total }: { remaining: number; total: number }) {
  return (
    <View accessibilityLabel={`${remaining} of ${total} petals left`} style={styles.flower}>
      {Array.from({ length: total }, (_, index) =>
        index < remaining ? (
          <Animated.View exiting={ZoomOut.duration(320)} key={index}>
            <AppText maxFontSizeMultiplier={1} style={styles.petal}>
              🌸
            </AppText>
          </Animated.View>
        ) : (
          <View key={index} style={styles.petalGone} />
        )
      )}
    </View>
  );
}

function WordPattern({ pattern }: { pattern: string }) {
  return (
    <View accessibilityLabel={`Word: ${pattern.replace(/_/g, "blank ")}`} style={styles.pattern}>
      {pattern.split("").map((char, index) =>
        char === " " ? (
          <View key={index} style={styles.space} />
        ) : (
          <View key={index} style={[styles.tile, char === "_" ? null : styles.tileFilled]}>
            {char !== "_" ? (
              <Animated.View entering={FadeIn.duration(220)}>
                <AppText maxFontSizeMultiplier={1.1} style={styles.tileText}>
                  {char.toUpperCase()}
                </AppText>
              </Animated.View>
            ) : null}
          </View>
        )
      )}
    </View>
  );
}

type PetalsGameProps = {
  session: PetalsSession;
  answers: GameAnswers<PetalsAnswer>;
  userId: string;
  partnerName: string;
  onPlayAgain: () => void;
};

export function PetalsGame({ session, answers, userId, partnerName, onPlayAgain }: PetalsGameProps) {
  const toast = useToast();
  const submitGuess = useSubmitSecretGuess();
  const { shakeStyle, shake } = useShake();
  const [solveText, setSolveText] = useState("");
  const [pendingLetter, setPendingLetter] = useState<string | null>(null);
  const { phase, isFresh } = useRevealOnce(session.id, session.status === "finished");
  const { state } = session;
  const isAuthor = session.createdBy === userId;
  const remaining = petalsRemaining(state);
  const triedLetters = new Set(state.letters);
  const word = state.result?.word ?? answers.mine?.word ?? answers.partner?.word ?? null;

  const guess = async (payload: { letter: string } | { word: string }) => {
    tapHaptic();
    try {
      const outcome = await submitGuess.mutateAsync({ sessionId: session.id, guess: payload });
      if (outcome.isCorrect) {
        if (outcome.finished) {
          celebrateHaptic();
        }
      } else {
        rejectHaptic();
        shake();
      }
      if ("word" in payload) {
        setSolveText("");
      }
    } catch (error) {
      rejectHaptic();
      toast.show({ tone: "warning", title: "That guess didn't go through", message: toGameActionMessage(error) });
    }
  };

  const tryLetter = async (letter: string) => {
    if (submitGuess.isPending || triedLetters.has(letter)) {
      return;
    }
    setPendingLetter(letter);
    await guess({ letter });
    setPendingLetter(null);
  };

  const header = (
    <Card style={styles.board}>
      {state.hint ? <Badge label={state.hint} tone="neutral" /> : null}
      <Animated.View style={shakeStyle}>
        <WordPattern pattern={session.status === "active" ? state.pattern : (word ?? state.pattern)} />
      </Animated.View>
      <Flower remaining={remaining} total={state.max_misses} />
      {state.attempts.length > 0 ? (
        <AppText align="center" color="textTertiary" variant="caption">
          {`Tried: ${state.attempts.join(", ")}`}
        </AppText>
      ) : null}
    </Card>
  );

  if (session.status === "active" && isAuthor) {
    return (
      <View style={styles.container}>
        {header}
        <Entrance>
          <WaitingForPartner
            message={`${partnerName} is guessing "${answers.mine?.word ?? "your word"}". You'll both see how it ends.`}
            partnerName={partnerName}
          />
        </Entrance>
      </View>
    );
  }

  if (session.status === "active") {
    const canSolve = normalizePetalsWord(solveText).length >= 2;
    return (
      <View style={styles.container}>
        {header}

        <View accessibilityLabel="Letters" style={styles.keyboard}>
          {PETALS_ALPHABET.map((letter) => {
            const tried = triedLetters.has(letter);
            const inWord = tried && state.pattern.includes(letter);
            return (
              <Pressable
                accessibilityLabel={`Letter ${letter.toUpperCase()}${tried ? (inWord ? ", in the word" : ", not in the word") : ""}`}
                accessibilityRole="button"
                accessibilityState={{ disabled: tried || submitGuess.isPending }}
                disabled={tried || submitGuess.isPending}
                key={letter}
                onPress={() => void tryLetter(letter)}
                style={({ pressed }) => [
                  styles.key,
                  tried ? (inWord ? styles.keyHit : styles.keyMiss) : null,
                  pendingLetter === letter ? styles.keyPending : null,
                  pressed ? styles.keyPressed : null,
                ]}
                testID={`petals-key-${letter}`}
              >
                <AppText
                  color={tried && !inWord ? "textTertiary" : "textPrimary"}
                  maxFontSizeMultiplier={1.1}
                  style={styles.keyText}
                >
                  {letter.toUpperCase()}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.solveRow}>
          <TextField
            autoCapitalize="none"
            autoCorrect={false}
            containerStyle={styles.solveField}
            label="Know the whole word?"
            maxLength={PETALS_WORD_MAX}
            onChangeText={setSolveText}
            onSubmitEditing={() => (canSolve ? void guess({ word: normalizePetalsWord(solveText) }) : undefined)}
            placeholder="A wrong guess costs a petal"
            returnKeyType="go"
            testID="petals-solve-input"
            value={solveText}
          />
          <Button
            disabled={!canSolve || submitGuess.isPending}
            onPress={() => void guess({ word: normalizePetalsWord(solveText) })}
            size="md"
            testID="petals-solve"
            title="Solve"
            variant="secondary"
          />
        </View>
      </View>
    );
  }

  if (phase === "checking") {
    return null;
  }

  const guessed = state.result?.guessed ?? false;
  const title =
    session.status === "cancelled"
      ? "This round was ended early"
      : isAuthor
        ? guessed
          ? `${partnerName} got it with ${remaining} ${remaining === 1 ? "petal" : "petals"} left`
          : `${partnerName} ran out of petals`
        : guessed
          ? "You got it!"
          : "Out of petals";

  return (
    <View style={styles.container}>
      {header}
      <Card style={styles.resultCard}>
        <AppText align="center" style={styles.resultEmoji}>
          {session.status === "cancelled" ? "🌙" : guessed ? "🌸" : "🥀"}
        </AppText>
        <AppText align="center" variant="headline">
          {title}
        </AppText>
        {word ? (
          <AppText align="center" color="textSecondary" variant="body">
            {`The word was "${word}".`}
          </AppText>
        ) : null}
        <EmojiBurst emojis={BURST_EMOJIS} spread="around" trigger={session.winnerUserId === userId && isFresh ? 1 : 0} />
      </Card>
      <Button onPress={onPlayAgain} testID="petals-again" title="Pick a word for them" />
    </View>
  );
}

function WaitingForPartner({ message, partnerName }: { message: string; partnerName: string }) {
  return (
    <Card style={styles.waiting} variant="muted">
      <AppText align="center" variant="label">{`Waiting on ${partnerName}`}</AppText>
      <AppText align="center" color="textSecondary" variant="caption">
        {message}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.lg,
  },
  board: {
    alignItems: "center",
    gap: spacing.md,
  },
  pattern: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
  },
  space: {
    width: spacing.md,
  },
  tile: {
    alignItems: "center",
    borderBottomColor: colors.borderStrong,
    borderBottomWidth: 3,
    height: 40,
    justifyContent: "flex-end",
    paddingBottom: 2,
    width: 28,
  },
  tileFilled: {
    borderBottomColor: details.accent,
  },
  tileText: {
    fontSize: 24,
    fontWeight: "700",
    lineHeight: 30,
  },
  flower: {
    alignItems: "center",
    flexDirection: "row",
    gap: 4,
    minHeight: 32,
  },
  petal: {
    fontSize: 22,
    lineHeight: 28,
  },
  petalGone: {
    backgroundColor: colors.border,
    borderRadius: radii.pill,
    height: 8,
    marginHorizontal: 7,
    width: 8,
  },
  keyboard: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    justifyContent: "center",
  },
  key: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.sm,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 40,
  },
  keyHit: {
    backgroundColor: details.tint,
    borderColor: details.accent,
  },
  keyMiss: {
    backgroundColor: colors.surfaceMuted,
    borderColor: "transparent",
  },
  keyPending: {
    opacity: 0.6,
  },
  keyPressed: {
    transform: [{ scale: 0.94 }],
  },
  keyText: {
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 22,
  },
  solveRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    gap: spacing.sm,
  },
  solveField: {
    flex: 1,
  },
  resultCard: {
    alignItems: "center",
    gap: spacing.sm,
    overflow: "visible",
  },
  resultEmoji: {
    fontSize: 40,
    lineHeight: 48,
  },
  waiting: {
    gap: spacing.xs,
  },
});
