import { useState } from "react";

import { useRouter } from "expo-router";

import { useToast } from "@/components/feedback/ToastProvider";
import type { StartGameInput } from "@/features/games/api/gamesApi";
import { QUESTIONS_PER_ROUND } from "@/features/games/constants";
import { GUESS_MY_ANSWER_DECK, pickRoundQuestions, THIS_OR_THAT_DECK } from "@/features/games/content";
import { useStartGame } from "@/features/games/hooks/useGameActions";
import { findActiveSession, getRecentQuestionIds } from "@/features/games/logic";
import type { GameSessionSummary, PlayGame } from "@/features/games/types";
import { selectionHaptic } from "@/lib/haptics/haptics";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";

function buildStartInput(
  game: Exclude<PlayGame, "tap_together" | "doodle_guess">,
  summaries: readonly GameSessionSummary[]
): StartGameInput {
  switch (game) {
    case "this_or_that":
      return {
        gameType: game,
        questions: pickRoundQuestions(THIS_OR_THAT_DECK, QUESTIONS_PER_ROUND, getRecentQuestionIds(summaries, game)),
      };
    case "guess_my_answer":
      return {
        gameType: game,
        questions: pickRoundQuestions(GUESS_MY_ANSWER_DECK, QUESTIONS_PER_ROUND, getRecentQuestionIds(summaries, game)),
      };
    case "tic_tac_toe":
    case "dots_and_boxes":
      return { gameType: game };
  }
}

/** Opens the round that's already going, or starts a fresh one. */
export function useOpenGame(summaries: readonly GameSessionSummary[]) {
  const router = useRouter();
  const toast = useToast();
  const startGame = useStartGame();
  const [pendingGame, setPendingGame] = useState<PlayGame | null>(null);

  const openGame = async (game: PlayGame, options: { replace?: boolean } = {}) => {
    const navigate = (href: string) => (options.replace ? router.replace(href) : router.push(href));

    if (game === "tap_together") {
      navigate("/(couple)/play/tap-together");
      return;
    }

    const activeSession = findActiveSession(summaries, game);
    if (activeSession) {
      navigate(`/(couple)/play/${activeSession.id}`);
      return;
    }

    if (game === "doodle_guess") {
      navigate("/(couple)/play/doodle");
      return;
    }

    setPendingGame(game);
    try {
      const result = await startGame.mutateAsync(buildStartInput(game, summaries));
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
