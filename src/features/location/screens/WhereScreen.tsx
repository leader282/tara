import { useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { EmptyState, ErrorState, LoadingState, Screen } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { WhereBody } from "@/features/location/components/WhereBody";
import { WhereMap } from "@/features/location/components/WhereMap";
import type { ShareDurationMinutes } from "@/features/location/constants";
import {
  readLocationAccess,
  requestSharePermission,
  resumeDeviceUpdates,
  type LocationAccess,
} from "@/features/location/device";
import { useLocationActions } from "@/features/location/hooks/useLocationActions";
import { useLocationShares } from "@/features/location/hooks/useLocationShares";
import { isShareLive } from "@/features/location/logic";
import { confirmHaptic } from "@/lib/haptics/haptics";
import { queryKeys } from "@/lib/query/queryKeys";
import { colors, spacing } from "@/theme/tokens";

export function WhereScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const coupleId = coupleHome.state.status === "paired" ? coupleHome.state.data.couple.id : null;
  const partnerName =
    coupleHome.state.status === "paired" ? coupleHome.state.data.partnerProfile.display_name : "Your partner";
  const shares = useLocationShares(coupleId);
  const actions = useLocationActions();
  const [access, setAccess] = useState<LocationAccess | "unknown">("unknown");

  const ownShare = shares.shares.find((share) => share.userId === user?.id && isShareLive(share)) ?? null;
  const ownShareId = ownShare?.id ?? null;
  const partnerShare =
    shares.shares.find((share) => share.userId !== user?.id && isShareLive(share)) ?? null;
  const shownAccess = ownShare ? access : "unknown";

  useEffect(() => {
    if (!ownShareId) {
      return;
    }

    let cancelled = false;
    void readLocationAccess().then((nextAccess) => {
      if (!cancelled) {
        setAccess(nextAccess);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [ownShareId]);

  const handleStart = async (minutes: ShareDurationMinutes) => {
    actions.clearActionError();
    try {
      const nextAccess = await actions.startShare(minutes);
      setAccess(nextAccess);
      confirmHaptic();
    } catch {
      // The notice under the choices explains it.
    }
  };

  const handleAllow = async () => {
    if (!ownShare) {
      return;
    }

    const nextAccess = await requestSharePermission();
    setAccess(nextAccess);
    if (nextAccess === "background" || nextAccess === "foreground") {
      await resumeDeviceUpdates({ shareId: ownShare.id, endsAt: ownShare.endsAt });
      void queryClient.invalidateQueries({ queryKey: queryKeys.location.all });
    }
  };

  const handleStop = (shareId: string) => {
    if (shareId !== ownShare?.id) {
      return;
    }

    Alert.alert("Stop sharing where you are?", "Your spot on the map is deleted. Nothing is kept.", [
      { text: "Keep sharing", style: "cancel" },
      {
        text: "Stop",
        style: "destructive",
        onPress: () => {
          void actions.stopShare(shareId).catch(() => undefined);
        },
      },
    ]);
  };

  if (coupleHome.isLoading || coupleHome.state.status === "loading") {
    return (
      <Screen edges={["top"]} headerTitle="Location">
        <LoadingState label="Checking where you're sharing..." />
      </Screen>
    );
  }

  if (coupleHome.state.status !== "paired") {
    return (
      <Screen centered edges={["top"]} headerTitle="Location">
        <EmptyState
          actionLabel="Back home"
          description="Sharing where you are opens once you're both here."
          icon="navigate-outline"
          onActionPress={() => router.replace("/(couple)")}
          title="Your space is still opening"
        />
      </Screen>
    );
  }

  return (
    <View style={styles.fill}>
      {shares.isLoading ? (
        <Screen edges={["top"]} headerTitle="Location">
          <LoadingState label="Checking where you're sharing..." />
        </Screen>
      ) : shares.friendlyError ? (
        <Screen edges={["top"]} headerTitle="Location">
          <ErrorState message={shares.friendlyError} onRetry={() => void shares.refetch()} title="Couldn't check" />
        </Screen>
      ) : (
        <>
          <WhereMap ownShare={ownShare} partnerName={partnerName} partnerShare={partnerShare} />
          <ScrollView
            contentContainerStyle={styles.sheetContent}
            style={styles.sheet}
            keyboardShouldPersistTaps="handled"
          >
            <WhereBody
              access={shownAccess}
              isStarting={actions.isStarting}
              isStopping={actions.isStopping}
              notice={actions.actionError}
              onAllow={() => void handleAllow()}
              onStart={(minutes) => void handleStart(minutes)}
              onStop={handleStop}
              ownShare={ownShare}
              partnerName={partnerName}
              partnerShare={partnerShare}
            />
          </ScrollView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    backgroundColor: colors.background,
    flex: 1,
  },
  sheet: {
    flexGrow: 0,
    maxHeight: "46%",
  },
  sheetContent: {
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
});
