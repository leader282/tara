import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  deleteLocationNote,
  dropLocationNote,
  startLocationShare,
  stopLocationShare,
} from "@/features/location/api/locationApi";
import type { ShareDurationMinutes } from "@/features/location/constants";
import {
  beginDeviceUpdates,
  readSpotForNote,
  requestSharePermission,
  stopDeviceUpdates,
} from "@/features/location/device";
import "@/features/location/locationTask";
import { LocationActionError, toLocationActionError, toLocationActionMessage } from "@/lib/errors/locationErrorMessages";
import { queryKeys } from "@/lib/query/queryKeys";

function invalidateLocation(queryClient: ReturnType<typeof useQueryClient>) {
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
    onSuccess: () => invalidateLocation(queryClient),
  });

  const stop = useMutation({
    mutationFn: async (shareId: string) => {
      await stopLocationShare(shareId);
      await stopDeviceUpdates();
    },
    onSuccess: () => invalidateLocation(queryClient),
  });

  const drop = useMutation({
    mutationFn: async (body: string) => {
      const spot = await readSpotForNote();
      return dropLocationNote({ body, ...spot });
    },
    onSuccess: () => invalidateLocation(queryClient),
  });

  const remove = useMutation({
    mutationFn: deleteLocationNote,
    onSuccess: () => invalidateLocation(queryClient),
  });

  const failed = [start, stop, drop, remove].find((mutation) => mutation.error);

  return {
    startShare: start.mutateAsync,
    stopShare: stop.mutateAsync,
    dropNote: drop.mutateAsync,
    deleteNote: remove.mutateAsync,
    isStarting: start.isPending,
    isStopping: stop.isPending,
    isDropping: drop.isPending,
    actionError: failed ? toLocationActionMessage(toLocationActionError(failed.error)) : null,
    clearActionError: () => {
      start.reset();
      stop.reset();
      drop.reset();
      remove.reset();
    },
  };
}
