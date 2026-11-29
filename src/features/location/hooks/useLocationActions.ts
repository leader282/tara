import { useMutation, useQueryClient } from "@tanstack/react-query";

import { startLocationShare, stopLocationShare } from "@/features/location/api/locationApi";
import type { ShareDurationMinutes } from "@/features/location/constants";
import { beginDeviceUpdates, requestSharePermission, stopDeviceUpdates } from "@/features/location/device";
import "@/features/location/locationTask";
import { LocationActionError, toLocationActionError, toLocationActionMessage } from "@/lib/errors/locationErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

function invalidateShares(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: queryKeys.location.all });
}

export function useLocationActions() {
  const queryClient = useQueryClient();

  const start = useMutation({
    mutationFn: async (minutes: ShareDurationMinutes) => {
      const access = await requestSharePermission();
      if (access === "denied") {
        throw new LocationActionError("permission_denied");
      }
      if (access === "unavailable") {
        throw new LocationActionError("unavailable");
      }

      const share = await startLocationShare(minutes);
      await beginDeviceUpdates({ shareId: share.shareId, endsAt: share.endsAt }, access);
      return access;
    },
    onSuccess: () => invalidateShares(queryClient),
  });

  const stop = useMutation({
    mutationFn: async (shareId: string) => {
      await stopLocationShare(shareId);
      await stopDeviceUpdates();
    },
    onSuccess: () => invalidateShares(queryClient),
  });

  return {
    startShare: start.mutateAsync,
    stopShare: stop.mutateAsync,
    isStarting: start.isPending,
    isStopping: stop.isPending,
    actionError: start.error
      ? toLocationActionMessage(toLocationActionError(start.error))
      : stop.error
        ? toLocationActionMessage(toLocationActionError(stop.error))
        : null,
    clearActionError: () => {
      start.reset();
      stop.reset();
    },
  };
}
