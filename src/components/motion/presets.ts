import { FadeInDown, FadeOut, LinearTransition, ZoomIn } from "react-native-reanimated";

import { motion, springs } from "@/theme/tokens";

const MAX_STAGGERED_ITEMS = 8;

/** Slides up into place; later items in a list wait a little longer. */
export function enterUp(index = 0) {
  return FadeInDown.delay(Math.min(index, MAX_STAGGERED_ITEMS) * motion.stagger)
    .springify()
    .damping(springs.gentle.damping)
    .stiffness(springs.gentle.stiffness);
}

/** Pops in with a small bounce, for marks, badges, and results. */
export function popIn(delay = 0) {
  return ZoomIn.delay(delay)
    .springify()
    .damping(springs.bouncy.damping)
    .stiffness(springs.bouncy.stiffness);
}

export function fadeOut() {
  return FadeOut.duration(motion.fast);
}

/** Lets siblings glide when something above them appears or leaves. */
export function settleLayout() {
  return LinearTransition.springify()
    .damping(springs.gentle.damping)
    .stiffness(springs.gentle.stiffness);
}
