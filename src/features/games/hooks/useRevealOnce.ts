import { useEffect, useState } from "react";

import { getItem, setItem } from "@/lib/storage/asyncStorage";

const REVEAL_KEY_PREFIX = "tara:games:revealed:";
const REVEAL_DELAY_MS = 450;

export type RevealPhase = "checking" | "hidden" | "shown";

export type RevealState = {
  phase: RevealPhase;
  /** True when this screen played the reveal, rather than showing one seen before. */
  isFresh: boolean;
};

/**
 * Plays a finished round's reveal the first time this phone shows it, however you got there, and
 * shows it straight away after that. While "checking", render nothing so the reveal doesn't replay.
 */
export function useRevealOnce(sessionId: string, isFinished: boolean): RevealState {
  const [state, setState] = useState<RevealState>({ phase: "checking", isFresh: false });

  useEffect(() => {
    if (!isFinished) {
      return;
    }

    const key = `${REVEAL_KEY_PREFIX}${sessionId}`;
    let isCancelled = false;
    let revealTimer: ReturnType<typeof setTimeout> | null = null;

    void getItem(key)
      .catch(() => null)
      .then((seen) => {
        if (isCancelled) {
          return;
        }

        if (seen) {
          setState({ phase: "shown", isFresh: false });
          return;
        }

        setState({ phase: "hidden", isFresh: true });
        revealTimer = setTimeout(() => {
          setState({ phase: "shown", isFresh: true });
          void setItem(key, "1").catch(() => undefined);
        }, REVEAL_DELAY_MS);
      });

    return () => {
      isCancelled = true;
      if (revealTimer) {
        clearTimeout(revealTimer);
      }
    };
  }, [isFinished, sessionId]);

  return isFinished ? state : { phase: "hidden", isFresh: false };
}
