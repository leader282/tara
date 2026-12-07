import { useQuery } from "@tanstack/react-query";

import { listSongPicks } from "@/features/music/api/musicApi";
import { toMusicActionMessage } from "@/lib/errors/musicErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

export function useSongPicks(coupleId: string | null | undefined) {
  const query = useQuery({
    queryKey: queryKeys.music.picks(coupleId ?? "unknown"),
    enabled: Boolean(coupleId),
    queryFn: () => listSongPicks(coupleId ?? ""),
  });

  return {
    picks: query.data ?? [],
    isLoading: query.isLoading,
    friendlyError: query.error ? toMusicActionMessage(query.error) : null,
    refetch: query.refetch,
  };
}
