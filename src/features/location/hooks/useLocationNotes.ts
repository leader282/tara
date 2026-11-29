import { useQuery } from "@tanstack/react-query";

import { listLocationNotes } from "@/features/location/api/locationApi";
import { toLocationActionMessage } from "@/lib/errors/locationErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

const UNKNOWN_KEY = "unknown";

export function useLocationNotes(coupleId: string | null | undefined) {
  const query = useQuery({
    queryKey: queryKeys.location.notes(coupleId ?? UNKNOWN_KEY),
    enabled: Boolean(coupleId),
    queryFn: () => listLocationNotes(coupleId ?? ""),
    refetchInterval: 120_000,
  });

  return {
    notes: query.data ?? [],
    isLoading: query.isLoading,
    friendlyError: query.error ? toLocationActionMessage(query.error) : null,
    refetch: query.refetch,
  };
}
