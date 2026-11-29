import { useQuery } from "@tanstack/react-query";

import { listLocationShares } from "@/features/location/api/locationApi";
import { toLocationActionMessage } from "@/lib/errors/locationErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

const UNKNOWN_KEY = "unknown";

export function useLocationShares(coupleId: string | null | undefined) {
  const query = useQuery({
    queryKey: queryKeys.location.shares(coupleId ?? UNKNOWN_KEY),
    enabled: Boolean(coupleId),
    queryFn: () => listLocationShares(coupleId ?? ""),
    refetchInterval: 60_000,
  });

  return {
    shares: query.data ?? [],
    isLoading: query.isLoading,
    isFetched: query.isFetched,
    isError: query.isError,
    friendlyError: query.error ? toLocationActionMessage(query.error) : null,
    refetch: query.refetch,
  };
}
