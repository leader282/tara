import { useState } from "react";

import { useRouter } from "expo-router";

import { useToast } from "@/components/feedback/ToastProvider";
import type { StartGameInput } from "@/features/games/api/gamesApi";
import { pickFinishSentenceRound, pickGuessMyAnswerRound } from "@/features/games/content";
import { useStartGame } from "@/features/games/hooks/useGameActions";
import { findActiveSession, getRecentQuestionIds } from "@/features/games/logic";
import type { GameSessionSummary, PlayGame } from "@/features/games/types";
import { selectionHaptic } from "@/lib/haptics/haptics";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";

// Games that need something chosen or written before a round exists open a setup screen instead.
const SETUP_ROUTES: Partial<Record<PlayGame, string>> = {
  tap_together: "/(couple)/play/tap-together",
  doodle_guess: "/(couple)/play/doodle",
  two_truths: "/(couple)/play/two-truths",
  petals: "/(couple)/play/petals",
  heart_to_heart: "/(couple)/play/heart-to-heart",
};

// Retired games start their replacement.
const REPLACEMENTS: Partial<Record<PlayGame, PlayGame>> = {
  this_or_that: "guess_my_answer",
  tic_tac_toe: "connect_four",
};

function buildStartInput(game: PlayGame, summaries: readonly GameSessionSummary[]): StartGameInput | null {
  switch (game) {
    case "guess_my_answer":
      return { gameType: game, questions: pickGuessMyAnswerRound(getRecentQuestionIds(summaries, game)) };
    case "finish_sentence":
      return { gameType: game, questions: pickFinishSentenceRound(getRecentQuestionIds(summaries, game)) };
    case "connect_four":
    case "memory_match":
    case "dots_and_boxes":
      return { gameType: game };
    default:
      return null;
  }
}

/** Opens the round that's already going, or starts a fresh one. */
export function useOpenGame(summaries: readonly GameSessionSummary[]) {
  const router = useRouter();
  const toast = useToast();
  const startGame = useStartGame();
  const [pendingGame, setPendingGame] = useState<PlayGame | null>(null);

  const openGame = async (requestedGame: PlayGame, options: { replace?: boolean } = {}) => {
    const game = REPLACEMENTS[requestedGame] ?? requestedGame;
    const navigate = (href: string) => (options.replace ? router.replace(href) : router.push(href));

    if (game === "tap_together") {
      navigate(SETUP_ROUTES.tap_together ?? "/(couple)/play");
      return;
    }

    const activeSession = findActiveSession(summaries, game);
    if (activeSession) {
      navigate(`/(couple)/play/${activeSession.id}`);
      return;
    }

    const setupRoute = SETUP_ROUTES[game];
    if (setupRoute) {
      navigate(setupRoute);
      return;
    }

    const input = buildStartInput(game, summaries);
    if (!input) {
      return;
    }

    setPendingGame(game);
    try {
      const result = await startGame.mutateAsync(input);
      selectionHaptic();
      navigate(`/(couple)/play/${result.gameSessionId}`);
    } catch (error) {
      toast.show({ tone: "warning", title: "Couldn't start that game", message: toGameActionMessage(error) });
    } finally {
      setPendingGame(null);
    }
  };

  return { openGame, pendingGame };
}
