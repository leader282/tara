import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  cancelGameSession,
  inviteToTapTogether,
  playGameMove,
  recordTapTogether,
  startDoodleRound,
  startGameSession,
  submitDoodleGuess,
  submitGameAnswer,
} from "@/features/games/api/gamesApi";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

// Every game action can change the Play tab, the round itself, and the shared timeline.
function useRefreshGames() {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.games.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.timeline.all }),
    ]);
  };
}

function friendly(error: unknown): string | null {
  return error ? toGameActionMessage(error) : null;
}

export function useStartGame() {
  const refresh = useRefreshGames();
  const mutation = useMutation({ mutationFn: startGameSession, onSuccess: refresh });
  return { ...mutation, friendlyError: friendly(mutation.error) };
}

export function useSubmitGameAnswer() {
  const refresh = useRefreshGames();
  const mutation = useMutation({ mutationFn: submitGameAnswer, onSuccess: refresh });
  return { ...mutation, friendlyError: friendly(mutation.error) };
}

export function usePlayGameMove() {
  const refresh = useRefreshGames();
  // A rejected move (say, the partner just took that spot) still needs a fresh board.
  const mutation = useMutation({ mutationFn: playGameMove, onSettled: refresh });
  return { ...mutation, friendlyError: friendly(mutation.error) };
}

export function useStartDoodle() {
  const refresh = useRefreshGames();
  const mutation = useMutation({ mutationFn: startDoodleRound, onSuccess: refresh });
  return { ...mutation, friendlyError: friendly(mutation.error) };
}

export function useSubmitDoodleGuess() {
  const refresh = useRefreshGames();
  const mutation = useMutation({ mutationFn: submitDoodleGuess, onSettled: refresh });
  return { ...mutation, friendlyError: friendly(mutation.error) };
}

export function useCancelGame() {
  const refresh = useRefreshGames();
  const mutation = useMutation({ mutationFn: cancelGameSession, onSuccess: refresh });
  return { ...mutation, friendlyError: friendly(mutation.error) };
}

export function useInviteToTapTogether() {
  const mutation = useMutation({ mutationFn: inviteToTapTogether });
  return { ...mutation, friendlyError: friendly(mutation.error) };
}

export function useRecordTapTogether() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: recordTapTogether,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.timeline.all }),
  });
}
