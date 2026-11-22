import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useToast } from "@/components/feedback/ToastProvider";
import { Breathing, EmojiBurst } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Button, Icon, Screen } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import {
  GAME_DETAILS,
  TAP_TOGETHER_BLOOM_MS,
  TAP_TOGETHER_HEARTBEAT_MS,
} from "@/features/games/constants";
import { useInviteToTapTogether, useRecordTapTogether } from "@/features/games/hooks/useGameActions";
import { useTapTogetherChannel } from "@/features/games/hooks/useTapTogetherChannel";
import type { TapTogetherInviteOutcome } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { celebrateHaptic, heartbeatHaptic, holdHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing, springs } from "@/theme/tokens";

const details = GAME_DETAILS.tap_together;
const TOUCH_SIZE = 104;
const BURST_EMOJIS = ["💗", "💞", "✨", "🫶"];
const PARTNER_COLOR = "#3F6FB0";

function inviteToast(outcome: TapTogetherInviteOutcome, partnerName: string) {
  switch (outcome) {
    case "sent":
      return { tone: "success" as const, title: "Invitation sent", message: `We let ${partnerName} know you're holding on.` };
    case "already_invited":
      return { tone: "info" as const, title: "Already on its way", message: `${partnerName} was invited a few minutes ago.` };
    case "quiet_hours":
      return {
        tone: "info" as const,
        title: `It's quiet hours for ${partnerName}`,
        message: "We didn't wake them. Try again a bit later.",
      };
    case "muted":
      return {
        tone: "info" as const,
        title: `${partnerName} isn't getting game notifications`,
        message: "They'll see you here whenever they open Tap together.",
      };
  }
}

export function TapTogetherScreen() {
  const goBack = useGoBack("/(couple)/play");
  const toast = useToast();
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "Your partner";
  const channel = useTapTogetherChannel(pairedData?.couple.id, user?.id);
  const invite = useInviteToTapTogether();
  const { mutate: recordTapTogether } = useRecordTapTogether();

  const [padSize, setPadSize] = useState({ width: 0, height: 0 });
  const [myDown, setMyDown] = useState(false);
  const [burst, setBurst] = useState(0);
  const [bloomed, setBloomed] = useState(false);
  const [heldSeconds, setHeldSeconds] = useState(0);
  const bloomedRef = useRef(false);

  const padWidth = useSharedValue(1);
  const padHeight = useSharedValue(1);
  const myX = useSharedValue(0);
  const myY = useSharedValue(0);
  const myPress = useSharedValue(0);
  const partnerX = useSharedValue(0);
  const partnerY = useSharedValue(0);
  const partnerPress = useSharedValue(0);
  const bloom = useSharedValue(0);

  const partnerTouch = channel.partnerHere ? channel.partnerTouch : null;
  const partnerDown = Boolean(partnerTouch?.down);
  const together = myDown && partnerDown;

  useEffect(() => {
    if (!partnerTouch) {
      partnerPress.set(withTiming(0, { duration: 220 }));
      return;
    }
    partnerX.set(withTiming(partnerTouch.x * padSize.width, { duration: 90 }));
    partnerY.set(withTiming(partnerTouch.y * padSize.height, { duration: 90 }));
    partnerPress.set(withSpring(partnerTouch.down ? 1 : 0, springs.bouncy));
  }, [padSize, partnerPress, partnerTouch, partnerX, partnerY]);

  const handleBloom = useCallback(() => {
    bloomedRef.current = true;
    setBloomed(true);
    setBurst((count) => count + 1);
    celebrateHaptic();
  }, []);

  useEffect(() => {
    if (!together) {
      bloom.set(withTiming(0, { duration: 350 }));
      return;
    }

    const startedAt = Date.now();
    const tick = () => setHeldSeconds(Math.floor((Date.now() - startedAt) / 1000));
    const reset = setTimeout(() => {
      setBloomed(false);
      tick();
    }, 0);
    const ticker = setInterval(tick, 250);
    const heartbeat = setInterval(heartbeatHaptic, TAP_TOGETHER_HEARTBEAT_MS);
    heartbeatHaptic();

    bloom.set(
      withTiming(1, { duration: TAP_TOGETHER_BLOOM_MS, easing: Easing.inOut(Easing.quad) }, (finished) => {
        if (finished) {
          scheduleOnRN(handleBloom);
        }
      })
    );

    return () => {
      clearTimeout(reset);
      clearInterval(ticker);
      clearInterval(heartbeat);
      if (bloomedRef.current) {
        recordTapTogether((Date.now() - startedAt) / 1000);
      }
      bloomedRef.current = false;
    };
  }, [bloom, handleBloom, recordTapTogether, together]);

  const sendTouch = channel.sendTouch;

  const handlePress = useCallback(
    (down: boolean, x: number, y: number) => {
      if (down) {
        holdHaptic();
      }
      setMyDown(down);
      sendTouch({ down, x, y }, "press");
    },
    [sendTouch]
  );

  const handleMove = useCallback((x: number, y: number) => sendTouch({ down: true, x, y }, "move"), [sendTouch]);

  const pan = Gesture.Pan()
    .minDistance(0)
    .maxPointers(1)
    .onBegin((event) => {
      myX.set(event.x);
      myY.set(event.y);
      myPress.set(withSpring(1, springs.bouncy));
      const x = Math.min(Math.max(event.x / padWidth.get(), 0), 1);
      const y = Math.min(Math.max(event.y / padHeight.get(), 0), 1);
      scheduleOnRN(handlePress, true, x, y);
    })
    .onUpdate((event) => {
      myX.set(event.x);
      myY.set(event.y);
      const x = Math.min(Math.max(event.x / padWidth.get(), 0), 1);
      const y = Math.min(Math.max(event.y / padHeight.get(), 0), 1);
      scheduleOnRN(handleMove, x, y);
    })
    .onFinalize((event) => {
      myPress.set(withTiming(0, { duration: 220 }));
      const x = Math.min(Math.max(event.x / padWidth.get(), 0), 1);
      const y = Math.min(Math.max(event.y / padHeight.get(), 0), 1);
      scheduleOnRN(handlePress, false, x, y);
    });

  const myTouchStyle = useAnimatedStyle(() => ({
    opacity: myPress.get() * 0.85,
    transform: [
      { translateX: myX.get() - TOUCH_SIZE / 2 },
      { translateY: myY.get() - TOUCH_SIZE / 2 },
      { scale: 0.55 + 0.45 * myPress.get() },
    ],
  }));

  const partnerTouchStyle = useAnimatedStyle(() => ({
    opacity: partnerPress.get() * 0.85,
    transform: [
      { translateX: partnerX.get() - TOUCH_SIZE / 2 },
      { translateY: partnerY.get() - TOUCH_SIZE / 2 },
      { scale: 0.55 + 0.45 * partnerPress.get() },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.1 + bloom.get() * 0.18,
    transform: [{ scale: 0.6 + bloom.get() * 0.9 }],
  }));

  const heartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + bloom.get() * 0.9 }],
  }));

  const backProps = { backLabel: "Back to Play", onBack: goBack };

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} {...backProps} />;
  }

  const handleInvite = async () => {
    try {
      const outcome = await invite.mutateAsync();
      toast.show(inviteToast(outcome, partnerName));
    } catch (error) {
      toast.show({ tone: "warning", title: "Couldn't send the invitation", message: toGameActionMessage(error) });
    }
  };

  const padMessage = (() => {
    if (channel.status === "connecting") {
      return "Connecting...";
    }
    if (channel.status === "unavailable") {
      return "Tap together can't connect right now. Check your connection and come back.";
    }
    if (together) {
      return bloomed ? `Holding on together · ${heldSeconds}s` : `Together · ${heldSeconds}s`;
    }
    if (!channel.partnerHere) {
      return myDown ? `Holding on. We'll show you when ${partnerName} is here.` : "Hold the screen";
    }
    if (partnerDown) {
      return `${partnerName} is holding on. Touch the screen!`;
    }
    return myDown ? `Holding on... waiting for ${partnerName}'s touch` : "Hold the screen together";
  })();

  return (
    <Screen {...backProps} eyebrow={`${details.emoji}  ${details.pace}`} testID="tap-together" title={details.name}>
      <View style={styles.presence}>
        <Breathing
          active={channel.partnerHere}
          scaleTo={1.4}
          style={[styles.presenceDot, channel.partnerHere ? styles.presenceDotHere : null]}
        />
        <AppText color={channel.partnerHere ? "textPrimary" : "textSecondary"} style={styles.presenceText} variant="label">
          {channel.partnerHere ? `${partnerName} is here` : `${partnerName} hasn't opened Tap together`}
        </AppText>
        {!channel.partnerHere && channel.status === "connected" ? (
          <Button
            icon="notifications-outline"
            loading={invite.isPending}
            onPress={() => void handleInvite()}
            size="sm"
            testID="tap-together-invite"
            title="Invite"
            variant="secondary"
          />
        ) : null}
      </View>

      <GestureDetector gesture={pan}>
        <View
          accessibilityHint={`Hold anywhere. When ${partnerName} holds at the same time, the heart blooms.`}
          accessibilityLabel={padMessage}
          accessible
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            setPadSize({ width, height });
            padWidth.set(width);
            padHeight.set(height);
          }}
          style={styles.pad}
          testID="tap-together-pad"
        >
          <View pointerEvents="none" style={styles.center}>
            <Animated.View style={[styles.glow, glowStyle]} />
            <Breathing active={together} durationMs={TAP_TOGETHER_HEARTBEAT_MS / 2} scaleTo={1.12}>
              <Animated.View style={heartStyle}>
                <AppText maxFontSizeMultiplier={1} style={styles.heart}>
                  {bloomed && together ? "💞" : "💗"}
                </AppText>
              </Animated.View>
            </Breathing>
          </View>

          <Animated.View pointerEvents="none" style={[styles.touch, styles.partnerTouch, partnerTouchStyle]}>
            <AppText color="inkText" variant="subtitle">
              {partnerName.slice(0, 1).toUpperCase()}
            </AppText>
          </Animated.View>
          <Animated.View pointerEvents="none" style={[styles.touch, styles.myTouch, myTouchStyle]} />

          <EmojiBurst count={16} distance={170} emojis={BURST_EMOJIS} spread="around" trigger={burst} />

          <View pointerEvents="none" style={styles.padCopy}>
            <AppText align="center" color="textSecondary" variant="label">
              {padMessage}
            </AppText>
          </View>
        </View>
      </GestureDetector>

      <View style={styles.note}>
        <Icon color="textTertiary" name="lock-closed-outline" size={14} />
        <AppText color="textTertiary" style={styles.noteText} variant="caption">
          {`${partnerName} only sees your touch while you're both on this screen. Nothing is saved except a small moment on your timeline.`}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  presence: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 40,
  },
  presenceDot: {
    backgroundColor: colors.borderStrong,
    borderRadius: radii.pill,
    height: 10,
    width: 10,
  },
  presenceDotHere: {
    backgroundColor: colors.success,
  },
  presenceText: {
    flex: 1,
  },
  pad: {
    backgroundColor: details.tint,
    borderRadius: radii.xl,
    experimental_backgroundImage: "linear-gradient(160deg, #FFF3EC 0%, #FCEBDD 55%, #F8E0E6 100%)",
    flex: 1,
    minHeight: 320,
    overflow: "hidden",
  },
  center: {
    alignItems: "center",
    bottom: 0,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
  glow: {
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    height: 220,
    position: "absolute",
    width: 220,
  },
  heart: {
    fontSize: 72,
    lineHeight: 86,
  },
  touch: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: TOUCH_SIZE,
    justifyContent: "center",
    left: 0,
    position: "absolute",
    top: 0,
    width: TOUCH_SIZE,
  },
  myTouch: {
    backgroundColor: "rgba(184, 82, 74, 0.35)",
    borderColor: colors.primary,
    borderWidth: 2,
  },
  partnerTouch: {
    backgroundColor: "rgba(63, 111, 176, 0.35)",
    borderColor: PARTNER_COLOR,
    borderWidth: 2,
  },
  padCopy: {
    bottom: spacing.xl,
    left: spacing.lg,
    position: "absolute",
    right: spacing.lg,
  },
  note: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: spacing.xs,
  },
  noteText: {
    flex: 1,
  },
});
