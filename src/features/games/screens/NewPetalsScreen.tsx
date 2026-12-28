import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useRouter } from "expo-router";

import { Entrance } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Button, EmptyState, InlineMessage, Screen, TextField } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { ChoiceCard } from "@/features/games/components/ChoiceCard";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import { GAME_DETAILS, PETALS_WORD_MAX } from "@/features/games/constants";
import { PETALS_HINTS, pickPetalsSuggestions } from "@/features/games/content";
import { useStartSecretRound } from "@/features/games/hooks/useGameActions";
import { useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { findActiveSession, isValidPetalsWord, normalizePetalsWord } from "@/features/games/logic";
import { confirmHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.petals;
const SUGGESTION_COUNT = 4;

export function NewPetalsScreen() {
  const router = useRouter();
  const goBack = useGoBack("/(couple)/play");
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "your partner";
  const summaries = useGameSummaries(pairedData?.couple.id);
  const startRound = useStartSecretRound();
  const [suggestions, setSuggestions] = useState(() => pickPetalsSuggestions(SUGGESTION_COUNT));
  const [word, setWord] = useState("");
  const [hint, setHint] = useState<string | null>(null);

  const backProps = { backLabel: "Back to Play", onBack: goBack };

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} {...backProps} />;
  }

  const active = findActiveSession(summaries.summaries, "petals");
  if (active) {
    const isMine = active.createdBy === user?.id;
    return (
      <Screen centered {...backProps}>
        <EmptyState
          actionLabel={isMine ? "Watch them guess" : "Start guessing"}
          description={isMine ? `${partnerName} is still guessing your word.` : "Guess theirs first, then pick one back."}
          emoji={details.emoji}
          onActionPress={() => router.replace(`/(couple)/play/${active.id}`)}
          title={isMine ? "Your word is still in play" : `${partnerName} picked a word for you`}
        />
      </Screen>
    );
  }

  const isValid = isValidPetalsWord(word);
  const showError = word.trim().length > 1 && !isValid;

  const send = async () => {
    if (!isValid) {
      return;
    }
    try {
      const sessionId = await startRound.mutateAsync({
        gameType: "petals",
        word: normalizePetalsWord(word),
        ...(hint ? { hint } : {}),
      });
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
          disabled={!isValid}
          icon="paper-plane-outline"
          loading={startRound.isPending}
          onPress={() => void send()}
          testID="petals-send"
          title={`Send to ${partnerName}`}
        />
      }
      scroll
      title="Pick a secret word"
    >
      <AppText color="textSecondary" variant="bodyMuted">
        {`${partnerName} guesses one letter at a time. Every wrong letter drops a petal, and there are six.`}
      </AppText>

      <TextField
        autoCapitalize="none"
        autoCorrect={false}
        errorMessage={showError ? "Letters only, at least two of them" : undefined}
        label="Your word or phrase"
        maxLength={PETALS_WORD_MAX}
        onChangeText={setWord}
        placeholder="Something they could guess"
        testID="petals-word"
        value={word}
      />

      <View style={styles.section}>
        <AppText color="textTertiary" variant="overline">
          Or pick one
        </AppText>
        {suggestions.map((suggestion, index) => (
          <Entrance index={index} key={suggestion.word}>
            <ChoiceCard
              accent={details.accent}
              accessibilityLabel={`${suggestion.word}, ${suggestion.hint}`}
              label={suggestion.word}
              onPress={() => {
                selectionHaptic();
                setWord(suggestion.word);
                setHint(suggestion.hint);
              }}
              selected={normalizePetalsWord(word) === suggestion.word}
              size="compact"
              testID={`petals-suggestion-${index}`}
              tint={details.tint}
            />
          </Entrance>
        ))}
        <Button
          icon="shuffle"
          onPress={() => setSuggestions(pickPetalsSuggestions(SUGGESTION_COUNT, suggestions.map((item) => item.word)))}
          size="md"
          title="Show different words"
          variant="ghost"
        />
      </View>

      <View style={styles.section}>
        <AppText color="textTertiary" variant="overline">
          Give a hint (optional)
        </AppText>
        <View style={styles.hints}>
          {PETALS_HINTS.map((option) => {
            const selected = hint === option;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                key={option}
                onPress={() => {
                  selectionHaptic();
                  setHint(selected ? null : option);
                }}
                style={[styles.hint, selected ? styles.hintSelected : null]}
                testID={`petals-hint-${option}`}
              >
                <AppText color={selected ? "textPrimary" : "textSecondary"} variant="caption">
                  {option}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </View>

      {startRound.friendlyError ? <InlineMessage message={startRound.friendlyError} tone="danger" /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  hints: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  hint: {
    backgroundColor: colors.surfaceMuted,
    borderColor: "transparent",
    borderRadius: radii.pill,
    borderWidth: 1.5,
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  hintSelected: {
    backgroundColor: details.tint,
    borderColor: details.accent,
  },
});
