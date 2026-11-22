import { useQuery } from "@tanstack/react-query";

import { getGameSessionDetail, getGameSessionSummaries } from "@/features/games/api/gamesApi";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

const UNKNOWN_KEY = "unknown";

export function useGameSummaries(coupleId: string | null | undefined) {
  const query = useQuery({
    queryKey: queryKeys.games.summaries(coupleId ?? UNKNOWN_KEY),
    enabled: Boolean(coupleId),
    queryFn: () => getGameSessionSummaries(coupleId ?? ""),
  });

  return {
    summaries: query.data ?? [],
    isLoading: query.isLoading,
    friendlyError: query.error ? toGameActionMessage(query.error) : null,
    refetch: query.refetch,
  };
}

export function useGameSession(sessionId: string | null | undefined, userId: string | null | undefined) {
  const query = useQuery({
    queryKey: queryKeys.games.session(sessionId ?? UNKNOWN_KEY, userId ?? UNKNOWN_KEY),
    enabled: Boolean(sessionId && userId),
    queryFn: () => getGameSessionDetail(sessionId ?? "", userId ?? ""),
  });

  return {
    detail: query.data ?? null,
    isLoading: query.isLoading,
    friendlyError: query.error ? toGameActionMessage(query.error) : null,
    refetch: query.refetch,
  };
}
