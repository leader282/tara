import { useEffect, useRef } from "react";
import { AppState } from "react-native";

import { useQueryClient } from "@tanstack/react-query";

import { useAuth } from "@/features/auth/hooks/useAuth";
import { purgeExpiredLocationShares } from "@/features/location/api/locationApi";
import { refreshSharedFix, resumeDeviceUpdates, stopDeviceUpdates } from "@/features/location/device";
import { useLocationShares } from "@/features/location/hooks/useLocationShares";
import { isShareLive } from "@/features/location/logic";
import "@/features/location/locationTask";
import { queryKeys } from "@/lib/query/queryKeys";

// Keeps a share this phone started updating until it ends, including after the app was closed.
// It never prompts. Starting a share, which asks permission, happens on the Where screen.
export function useLocationSharingSession(coupleId: string | null | undefined): void {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { shares, isFetched, isError } = useLocationShares(coupleId);
  const ownShare = shares.find((share) => share.userId === user?.id && isShareLive(share)) ?? null;
  const ownShareId = ownShare?.id ?? null;
  const ownShareEndsAt = ownShare?.endsAt ?? null;
  const hadCouple = useRef(false);

  useEffect(() => {
    if (coupleId) {
      hadCouple.current = true;
    }
  }, [coupleId]);

  useEffect(() => {
    if (!coupleId) {
      return;
    }

    void purgeExpiredLocationShares()
      .then(() => queryClient.invalidateQueries({ queryKey: queryKeys.location.all }))
      .catch(() => undefined);
  }, [coupleId, queryClient]);

  useEffect(() => {
    if (!coupleId) {
      if (hadCouple.current) {
        void stopDeviceUpdates();
      }
      return;
    }

    if (!isFetched || isError) {
      return;
    }

    if (!ownShareId) {
      void stopDeviceUpdates();
      return;
    }

    const share = { shareId: ownShareId, endsAt: ownShareEndsAt };
    void resumeDeviceUpdates(share);

    const timer = ownShareEndsAt
      ? setTimeout(() => {
          void stopDeviceUpdates();
          void queryClient.invalidateQueries({ queryKey: queryKeys.location.all });
        }, Math.max(Date.parse(ownShareEndsAt) - Date.now(), 0) + 1000)
      : null;

    const appState = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void refreshSharedFix().then(() => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.location.all });
        });
      }
    });

    return () => {
      if (timer) {
        clearTimeout(timer);
      }
      appState.remove();
    };
  }, [coupleId, isError, isFetched, ownShareEndsAt, ownShareId, queryClient]);
}
