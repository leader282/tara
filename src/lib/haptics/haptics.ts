import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

const HEARTBEAT_GAP_MS = 130;

function fire(effect: () => Promise<void>): void {
  // Feedback is a nicety: devices without a haptics engine, or with touch feedback turned off,
  // should never surface an error.
  effect().catch(() => undefined);
}

function android(type: Haptics.AndroidHaptics, fallback: () => Promise<void>): () => Promise<void> {
  return Platform.OS === "android" ? () => Haptics.performAndroidHapticsAsync(type) : fallback;
}

/** Choosing between options, like a pulse type or a This or That card. */
export function selectionHaptic(): void {
  fire(android(Haptics.AndroidHaptics.Clock_Tick, () => Haptics.selectionAsync()));
}

/** A light tap that lands, like placing a mark on a board. */
export function tapHaptic(): void {
  fire(
    android(Haptics.AndroidHaptics.Virtual_Key, () =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    )
  );
}

/** Something was sent or saved. */
export function confirmHaptic(): void {
  fire(
    android(Haptics.AndroidHaptics.Confirm, () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    )
  );
}

/** A gentle "not quite", like a wrong guess. */
export function rejectHaptic(): void {
  fire(
    android(Haptics.AndroidHaptics.Reject, () =>
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
    )
  );
}

/** Pressing and holding starts something. */
export function holdHaptic(): void {
  fire(
    android(Haptics.AndroidHaptics.Long_Press, () =>
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft)
    )
  );
}

/** A reveal, a win, or a moment worth a small celebration. */
export function celebrateHaptic(): void {
  fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** A soft lub-dub, felt by both partners while they hold on together. */
export function heartbeatHaptic(): void {
  fire(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await new Promise((resolve) => setTimeout(resolve, HEARTBEAT_GAP_MS));
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  });
}
