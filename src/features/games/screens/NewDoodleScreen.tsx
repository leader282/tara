import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";

import { useRouter } from "expo-router";

import { Entrance, popIn } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Badge, Button, EmptyState, IconButton, InlineMessage, Screen } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { ChoiceCard } from "@/features/games/components/ChoiceCard";
import { DoodleCanvas } from "@/features/games/components/DoodleCanvas";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import {
  DOODLE_BRUSHES,
  DOODLE_COLORS,
  DOODLE_MAX_COORDINATES,
  DOODLE_MAX_STROKES,
  DOODLE_WORD_CHOICES,
  GAME_DETAILS,
} from "@/features/games/constants";
import { pickDoodleWords } from "@/features/games/content";
import { useStartDoodle } from "@/features/games/hooks/useGameActions";
import { useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { countDoodleCoordinates, findActiveSession } from "@/features/games/logic";
import type { DoodleStroke } from "@/features/games/types";
import { confirmHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.doodle_guess;

function Toolbar({
  color,
  brush,
  canUndo,
  onColor,
  onBrush,
  onUndo,
  onClear,
}: {
  color: string;
  brush: number;
  canUndo: boolean;
  onColor: (value: string) => void;
  onBrush: (value: number) => void;
  onUndo: () => void;
  onClear: () => void;
}) {
  return (
    <View style={styles.toolbar}>
      <View style={styles.swatches}>
        {DOODLE_COLORS.map((swatch) => (
          <Pressable
            accessibilityLabel={`Color ${swatch}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: swatch === color }}
            hitSlop={4}
            key={swatch}
            onPress={() => {
              selectionHaptic();
              onColor(swatch);
            }}
            style={[styles.swatch, { backgroundColor: swatch }, swatch === color ? styles.swatchSelected : null]}
          />
        ))}
      </View>
      <View style={styles.toolRow}>
        <View style={styles.brushes}>
          {DOODLE_BRUSHES.map((option) => (
            <Pressable
              accessibilityLabel={`${option.label} brush`}
              accessibilityRole="radio"
              accessibilityState={{ checked: option.width === brush }}
              key={option.label}
              onPress={() => {
                selectionHaptic();
                onBrush(option.width);
              }}
              style={[styles.brush, option.width === brush ? styles.brushSelected : null]}
            >
              <View
                style={[
                  styles.brushDot,
                  { backgroundColor: color, height: option.width / 2 + 4, width: option.width / 2 + 4 },
                ]}
              />
            </Pressable>
          ))}
        </View>
        <View style={styles.actions}>
          <IconButton accessibilityLabel="Undo the last stroke" disabled={!canUndo} icon="arrow-undo" onPress={onUndo} variant="surface" />
          <IconButton accessibilityLabel="Clear the drawing" disabled={!canUndo} icon="trash-outline" onPress={onClear} variant="surface" />
        </View>
      </View>
    </View>
  );
}

export function NewDoodleScreen() {
  const router = useRouter();
  const goBack = useGoBack("/(couple)/play");
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "your partner";
  const summaries = useGameSummaries(pairedData?.couple.id);
  const startDoodle = useStartDoodle();
  const [words, setWords] = useState(() => pickDoodleWords(DOODLE_WORD_CHOICES));
  const [word, setWord] = useState<string | null>(null);
  const [strokes, setStrokes] = useState<DoodleStroke[]>([]);
  const [color, setColor] = useState<string>(DOODLE_COLORS[0]);
  const [brush, setBrush] = useState<number>(DOODLE_BRUSHES[1].width);

  const backProps = { backLabel: "Back to Play", onBack: goBack };

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} {...backProps} />;
  }

  const activeDoodle = findActiveSession(summaries.summaries, "doodle_guess");
  if (activeDoodle) {
    const isMine = activeDoodle.createdBy === user?.id;
    return (
      <Screen centered {...backProps}>
        <EmptyState
          actionLabel={isMine ? "See your doodle" : "Guess it"}
          description={
            isMine
              ? `${partnerName} hasn't guessed it yet. You can draw another once they have.`
              : "Guess theirs first, then draw one back."
          }
          emoji={details.emoji}
          onActionPress={() => router.replace(`/(couple)/play/${activeDoodle.id}`)}
          title={isMine ? "Your doodle is still waiting" : `${partnerName} drew something for you`}
        />
      </Screen>
    );
  }

  const coordinateCount = countDoodleCoordinates(strokes);
  const isFull = strokes.length >= DOODLE_MAX_STROKES || coordinateCount >= DOODLE_MAX_COORDINATES;

  const send = async () => {
    if (!word || strokes.length === 0) {
      return;
    }
    try {
      const sessionId = await startDoodle.mutateAsync({ word, strokes });
      confirmHaptic();
      router.replace(`/(couple)/play/${sessionId}`);
    } catch {
      // The friendly message is shown from mutation state.
    }
  };

  if (!word) {
    return (
      <Screen {...backProps} eyebrow={`${details.emoji}  ${details.pace}`} scroll title="Pick a word">
        <AppText color="textSecondary" variant="bodyMuted">
          {`Only you can see it. ${partnerName} gets three tries to guess what you drew.`}
        </AppText>
        <View style={styles.words}>
          {words.map((option, index) => (
            <Entrance index={index} key={option}>
              <ChoiceCard
                accent={details.accent}
                label={option}
                onPress={() => {
                  selectionHaptic();
                  setWord(option);
                }}
                selected={false}
                size="compact"
                testID={`doodle-word-${index}`}
                tint={details.tint}
              />
            </Entrance>
          ))}
        </View>
        <Button
          icon="shuffle"
          onPress={() => setWords(pickDoodleWords(DOODLE_WORD_CHOICES, words))}
          size="md"
          title="Show different words"
          variant="ghost"
        />
      </Screen>
    );
  }

  return (
    <Screen {...backProps} headerTitle="Doodle and guess">
      <Animated.View entering={FadeInRight} style={styles.drawStep}>
        <View style={styles.wordRow}>
          <View style={styles.wordCopy}>
            <AppText color="textSecondary" variant="caption">
              You&apos;re drawing
            </AppText>
            <Animated.View entering={popIn(80)}>
              <AppText variant="headline">{word}</AppText>
            </Animated.View>
          </View>
          <Badge icon="lock-closed" label="Secret" tone="warning" />
        </View>

        <DoodleCanvas
          color={color}
          disabled={isFull || startDoodle.isPending}
          onStrokeEnd={(stroke) => setStrokes((current) => [...current, stroke])}
          strokes={strokes}
          width={brush}
        />

        <Toolbar
          brush={brush}
          canUndo={strokes.length > 0}
          color={color}
          onBrush={setBrush}
          onClear={() => setStrokes([])}
          onColor={setColor}
          onUndo={() => setStrokes((current) => current.slice(0, -1))}
        />

        {isFull ? (
          <InlineMessage message="That's a detailed doodle! Send it, or undo a stroke to keep drawing." tone="info" />
        ) : (
          <AppText align="center" color="textTertiary" variant="caption">
            No letters or numbers. That would be too easy.
          </AppText>
        )}
        {startDoodle.friendlyError ? <InlineMessage message={startDoodle.friendlyError} tone="danger" /> : null}

        <View style={styles.sendRow}>
          <Button onPress={() => setWord(null)} size="md" style={styles.changeWord} title="Change word" variant="ghost" />
          <Button
            disabled={strokes.length === 0}
            icon="paper-plane-outline"
            loading={startDoodle.isPending}
            onPress={() => void send()}
            style={styles.send}
            testID="doodle-send"
            title={`Send to ${partnerName}`}
          />
        </View>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  words: {
    gap: spacing.sm,
  },
  drawStep: {
    flex: 1,
    gap: spacing.md,
  },
  wordRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  wordCopy: {
    gap: 2,
  },
  toolbar: {
    gap: spacing.md,
  },
  swatches: {
    flexDirection: "row",
    gap: spacing.md,
    justifyContent: "center",
  },
  swatch: {
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 3,
    height: 32,
    width: 32,
  },
  swatchSelected: {
    boxShadow: `0px 0px 0px 2px ${colors.textPrimary}`,
  },
  toolRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  brushes: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  brush: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  brushSelected: {
    borderColor: colors.textPrimary,
    borderWidth: 2,
  },
  brushDot: {
    borderRadius: radii.pill,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  sendRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: "auto",
  },
  changeWord: {
    flex: 1,
  },
  send: {
    flex: 2,
  },
});
