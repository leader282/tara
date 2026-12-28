import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";

import { useRouter } from "expo-router";

import { useToast } from "@/components/feedback/ToastProvider";
import { Breathing, Entrance, popIn } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  InlineMessage,
  Screen,
  SegmentedControl,
} from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { ChoiceCard } from "@/features/games/components/ChoiceCard";
import { DoodleCanvas } from "@/features/games/components/DoodleCanvas";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import {
  DOODLE_BRUSHES,
  DOODLE_COLORS,
  DOODLE_ERASER_COLOR,
  DOODLE_MAX_COORDINATES,
  DOODLE_MAX_STROKES,
  GAME_DETAILS,
} from "@/features/games/constants";
import { pickDoodleDecoys, pickDoodleWords } from "@/features/games/content";
import { useCountdown } from "@/features/games/hooks/useCountdown";
import { useDoodleLiveChannel } from "@/features/games/hooks/useDoodleLiveChannel";
import { useInviteToWatchDoodle, useStartDoodle } from "@/features/games/hooks/useGameActions";
import { useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { countDoodleCoordinates, findActiveSession } from "@/features/games/logic";
import type { DoodleOptions, DoodleStroke, DoodleTimer } from "@/features/games/types";
import { confirmHaptic, rejectHaptic, selectionHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

const details = GAME_DETAILS.doodle_guess;
const DIFFICULTY_EMOJIS = ["🟢", "🟡", "🔴"];
const DIFFICULTY_LABELS = ["easy", "medium", "hard"];

type TimerValue = "off" | "30" | "60" | "90";
const TIMER_SEGMENTS: readonly { label: string; value: TimerValue }[] = [
  { label: "Off", value: "off" },
  { label: "30s", value: "30" },
  { label: "60s", value: "60" },
  { label: "90s", value: "90" },
];
const GUESS_MODES: readonly { label: string; value: "type" | "choices" }[] = [
  { label: "Type it (3 tries)", value: "type" },
  { label: "Pick from 4 (1 try)", value: "choices" },
];

const toTimer = (value: TimerValue): DoodleTimer | null => (value === "off" ? null : (Number(value) as DoodleTimer));
const fromTimer = (value: DoodleTimer | null): TimerValue => (value === null ? "off" : (String(value) as TimerValue));

function RoundSettings({
  options,
  onChange,
  partnerName,
}: {
  options: DoodleOptions;
  onChange: (options: DoodleOptions) => void;
  partnerName: string;
}) {
  return (
    <Card padding="md" style={styles.settings}>
      <AppText variant="label">Round settings</AppText>
      <View style={styles.setting}>
        <AppText color="textSecondary" variant="caption">
          Your drawing time
        </AppText>
        <SegmentedControl
          accessibilityLabel="Drawing time"
          onChange={(value) => onChange({ ...options, drawSeconds: toTimer(value) })}
          options={TIMER_SEGMENTS}
          value={fromTimer(options.drawSeconds)}
        />
      </View>
      <View style={styles.setting}>
        <AppText color="textSecondary" variant="caption">
          {`How ${partnerName} guesses`}
        </AppText>
        <SegmentedControl
          accessibilityLabel="Guessing style"
          onChange={(value) => onChange({ ...options, choices: value === "choices" })}
          options={GUESS_MODES}
          value={options.choices ? "choices" : "type"}
        />
      </View>
      <View style={styles.setting}>
        <AppText color="textSecondary" variant="caption">
          {`${partnerName}'s guessing time`}
        </AppText>
        <SegmentedControl
          accessibilityLabel="Guessing time"
          onChange={(value) => onChange({ ...options, guessSeconds: toTimer(value) })}
          options={TIMER_SEGMENTS}
          value={fromTimer(options.guessSeconds)}
        />
      </View>
    </Card>
  );
}

function Toolbar({
  color,
  brush,
  erasing,
  canUndo,
  onColor,
  onEraser,
  onBrush,
  onUndo,
  onClear,
}: {
  color: string;
  brush: number;
  erasing: boolean;
  canUndo: boolean;
  onColor: (value: string) => void;
  onEraser: () => void;
  onBrush: (value: number) => void;
  onUndo: () => void;
  onClear: () => void;
}) {
  return (
    <View style={styles.toolbar}>
      <View style={styles.swatches}>
        {DOODLE_COLORS.map((swatch) => {
          const selected = !erasing && swatch === color;
          return (
            <Pressable
              accessibilityLabel={`Color ${swatch}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              hitSlop={3}
              key={swatch}
              onPress={() => {
                selectionHaptic();
                onColor(swatch);
              }}
              style={[styles.swatch, { backgroundColor: swatch }, selected ? styles.swatchSelected : null]}
              testID={`doodle-color-${swatch.slice(1).toLowerCase()}`}
            />
          );
        })}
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
                  erasing ? styles.brushDotEraser : { backgroundColor: color },
                  { height: Math.min(option.width / 1.6 + 4, 30), width: Math.min(option.width / 1.6 + 4, 30) },
                ]}
              />
            </Pressable>
          ))}
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityLabel="Eraser"
            accessibilityRole="switch"
            accessibilityState={{ checked: erasing }}
            onPress={() => {
              selectionHaptic();
              onEraser();
            }}
            style={[styles.brush, erasing ? styles.brushSelected : null]}
            testID="doodle-eraser"
          >
            <AppText maxFontSizeMultiplier={1}>🧽</AppText>
          </Pressable>
          <IconButton accessibilityLabel="Undo the last stroke" disabled={!canUndo} icon="arrow-undo" onPress={onUndo} variant="surface" />
          <IconButton accessibilityLabel="Clear the drawing" disabled={!canUndo} icon="trash-outline" onPress={onClear} variant="surface" />
        </View>
      </View>
    </View>
  );
}

function DrawStep({
  word,
  options,
  coupleId,
  userId,
  partnerName,
  onChangeWord,
}: {
  word: string;
  options: DoodleOptions;
  coupleId: string;
  userId: string | undefined;
  partnerName: string;
  onChangeWord: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const startDoodle = useStartDoodle();
  const inviteToWatch = useInviteToWatchDoodle();
  const [strokes, setStrokes] = useState<DoodleStroke[]>([]);
  const strokesRef = useRef<DoodleStroke[]>([]);
  const [color, setColor] = useState<string>(DOODLE_COLORS[0]);
  const [erasing, setErasing] = useState(false);
  const [brush, setBrush] = useState<number>(DOODLE_BRUSHES[1].width);
  const [deadline] = useState(() => (options.drawSeconds ? Date.now() + options.drawSeconds * 1000 : null));
  const secondsLeft = useCountdown(deadline);
  const timeUp = secondsLeft === 0;
  const autoSentRef = useRef(false);
  const [decoys] = useState(() => pickDoodleDecoys(word));

  const getStrokes = useCallback(() => strokesRef.current, []);
  const live = useDoodleLiveChannel(coupleId, userId, "drawer", {
    getStrokes,
    pattern: word.replace(/[a-z]/gi, "_"),
  });
  const { sendSent, sendStroke, sendUndo, sendClear } = live;

  const updateStrokes = (next: DoodleStroke[]) => {
    strokesRef.current = next;
    setStrokes(next);
  };

  const coordinateCount = countDoodleCoordinates(strokes);
  const isFull = strokes.length >= DOODLE_MAX_STROKES || coordinateCount >= DOODLE_MAX_COORDINATES;

  const send = useCallback(async () => {
    if (strokesRef.current.length === 0) {
      return;
    }
    try {
      const sessionId = await startDoodle.mutateAsync({ word, strokes: strokesRef.current, options, decoys });
      confirmHaptic();
      sendSent(sessionId);
      router.replace(`/(couple)/play/${sessionId}`);
    } catch {
      // The friendly message is shown from mutation state.
    }
  }, [decoys, options, router, sendSent, startDoodle, word]);

  useEffect(() => {
    if (!timeUp || autoSentRef.current) {
      return;
    }
    autoSentRef.current = true;
    rejectHaptic();
    if (strokesRef.current.length > 0) {
      void send();
    }
  }, [send, timeUp]);

  const invite = async () => {
    try {
      const outcome = await inviteToWatch.mutateAsync();
      const message =
        outcome === "sent" || outcome === "already_invited"
          ? `We let ${partnerName} know. Keep drawing.`
          : outcome === "quiet_hours"
            ? `It's ${partnerName}'s quiet hours, so we didn't ping them.`
            : `${partnerName} has game invites turned off.`;
      toast.show({ tone: outcome === "sent" || outcome === "already_invited" ? "success" : "info", title: message });
    } catch {
      toast.show({ tone: "warning", title: "Couldn't send the invite" });
    }
  };

  return (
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
        {secondsLeft !== null ? (
          <Badge
            icon="timer-outline"
            label={timeUp ? "Time's up" : `${secondsLeft}s`}
            tone={secondsLeft <= 10 ? "danger" : "warning"}
          />
        ) : (
          <Badge icon="lock-closed" label="Secret" tone="warning" />
        )}
      </View>

      {live.partnerWatching ? (
        <View style={styles.liveRow} testID="doodle-partner-watching">
          <Breathing scaleTo={1.3} style={styles.liveDot} />
          <AppText color="success" variant="caption">{`${partnerName} is watching live`}</AppText>
        </View>
      ) : live.status === "connected" ? (
        <Pressable
          accessibilityRole="button"
          disabled={inviteToWatch.isPending}
          onPress={() => void invite()}
          style={styles.liveRow}
          testID="doodle-invite-watch"
        >
          <Icon color="textSecondary" name="eye-outline" size={16} />
          <AppText color="textSecondary" variant="caption">{`Invite ${partnerName} to watch you draw`}</AppText>
        </Pressable>
      ) : null}

      <DoodleCanvas
        color={erasing ? DOODLE_ERASER_COLOR : color}
        disabled={isFull || timeUp || startDoodle.isPending}
        onStrokeEnd={(stroke) => {
          updateStrokes([...strokesRef.current, stroke]);
          sendStroke(stroke);
        }}
        strokes={strokes}
        width={brush}
      />

      <Toolbar
        brush={brush}
        canUndo={strokes.length > 0 && !timeUp}
        color={color}
        erasing={erasing}
        onBrush={setBrush}
        onClear={() => {
          updateStrokes([]);
          sendClear();
        }}
        onColor={(value) => {
          setColor(value);
          setErasing(false);
        }}
        onEraser={() => setErasing((current) => !current)}
        onUndo={() => {
          updateStrokes(strokesRef.current.slice(0, -1));
          sendUndo();
        }}
      />

      {timeUp && strokes.length === 0 ? (
        <InlineMessage message="Time ran out before anything was drawn. Pick a word and try again." tone="warning" />
      ) : isFull ? (
        <InlineMessage message="That's a detailed doodle! Send it, or undo a stroke to keep drawing." tone="info" />
      ) : (
        <AppText align="center" color="textTertiary" variant="caption">
          No letters or numbers. That would be too easy.
        </AppText>
      )}
      {startDoodle.friendlyError ? <InlineMessage message={startDoodle.friendlyError} tone="danger" /> : null}

      <View style={styles.sendRow}>
        <Button onPress={onChangeWord} size="md" style={styles.changeWord} title="Change word" variant="ghost" />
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
  const [words, setWords] = useState(() => pickDoodleWords());
  const [word, setWord] = useState<string | null>(null);
  const [options, setOptions] = useState<DoodleOptions>({ drawSeconds: null, guessSeconds: null, choices: false });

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

  if (!word) {
    return (
      <Screen {...backProps} eyebrow={`${details.emoji}  ${details.pace}`} scroll title="Pick a word">
        <AppText color="textSecondary" variant="bodyMuted">
          {`Only you can see it. One easy, one medium, one hard. If ${partnerName} is online, they can watch you draw it live.`}
        </AppText>
        <View style={styles.words}>
          {words.map((option, index) => (
            <Entrance index={index} key={option}>
              <ChoiceCard
                accent={details.accent}
                accessibilityLabel={`${option}, ${DIFFICULTY_LABELS[index] ?? ""}`}
                emoji={DIFFICULTY_EMOJIS[index]}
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
          onPress={() => setWords(pickDoodleWords(words))}
          size="md"
          title="Show different words"
          variant="ghost"
        />
        <RoundSettings onChange={setOptions} options={options} partnerName={partnerName} />
      </Screen>
    );
  }

  return (
    <Screen {...backProps} headerTitle="Doodle and guess">
      <DrawStep
        coupleId={pairedData.couple.id}
        key={word}
        onChangeWord={() => setWord(null)}
        options={options}
        partnerName={partnerName}
        userId={user?.id}
        word={word}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  words: {
    gap: spacing.sm,
  },
  settings: {
    gap: spacing.md,
  },
  setting: {
    gap: spacing.xs,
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
  liveRow: {
    alignItems: "center",
    alignSelf: "flex-start",
    flexDirection: "row",
    gap: spacing.xs,
    minHeight: 32,
  },
  liveDot: {
    backgroundColor: colors.success,
    borderRadius: radii.pill,
    height: 8,
    width: 8,
  },
  toolbar: {
    gap: spacing.md,
  },
  swatches: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "center",
  },
  swatch: {
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 3,
    height: 30,
    width: 30,
  },
  swatchSelected: {
    boxShadow: `0px 0px 0px 2px ${colors.textPrimary}`,
  },
  toolRow: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  brushes: {
    flexDirection: "row",
    gap: spacing.xs,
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
  brushDotEraser: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
    borderWidth: 1.5,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.xs,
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
