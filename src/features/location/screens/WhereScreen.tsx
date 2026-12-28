import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, Linking, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";

import { useQueryClient } from "@tanstack/react-query";

import { EmptyState, ErrorState, LoadingState, Screen } from "@/components/ui";
import {
  dismissKeyboardOnTap,
  useFocusedInputReveal,
} from "@/components/ui/useFocusedInputReveal";
import { useKeyboardOverlap } from "@/components/ui/useKeyboardOverlap";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { BetweenUsCard, type PartnerSpot } from "@/features/location/components/BetweenUsCard";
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
import { useLocationNotes } from "@/features/location/hooks/useLocationNotes";
import { useLocationShares } from "@/features/location/hooks/useLocationShares";
import { useMapSpot } from "@/features/location/hooks/useMapSpot";
import {
  apartCopy,
  directionsUrl,
  isShareLive,
  meetupSearchUrl,
  midpointOf,
} from "@/features/location/logic";
import type { LocationShare } from "@/features/location/types";
import { confirmHaptic } from "@/lib/haptics/haptics";
import { queryKeys } from "@/lib/query/queryKeys";
import { colors, radii, spacing } from "@/theme/tokens";

function spotOf(share: LocationShare | null) {
  const place = share?.places[0];
  return place ? { latitude: place.latitude, longitude: place.longitude } : null;
}

export function WhereScreen() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { height: windowHeight } = useWindowDimensions();
  const coupleHome = useCoupleHome();
  const paired = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const coupleId = paired?.couple.id ?? null;
  const partnerName = paired?.partnerProfile.display_name ?? "Your partner";
  const myName = paired?.currentUserProfile.display_name ?? "You";
  const shares = useLocationShares(coupleId);
  const notes = useLocationNotes(coupleId);
  const actions = useLocationActions();
  const [access, setAccess] = useState<LocationAccess | "unknown">("unknown");
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [sheetHeight, setSheetHeight] = useState(0);
  const [halfwayShown, setHalfwayShown] = useState(false);
  const mapSpot = useMapSpot();
  const sheetRef = useRef<View>(null);
  const keyboardOverlap = useKeyboardOverlap(sheetRef);
  const sheetScrollRef = useRef<ScrollView>(null);
  const { trackScroll } = useFocusedInputReveal(sheetScrollRef);

  const ownShare = shares.shares.find((share) => share.userId === user?.id && isShareLive(share)) ?? null;
  const ownShareId = ownShare?.id ?? null;
  const partnerShare =
    shares.shares.find((share) => share.userId !== user?.id && isShareLive(share)) ?? null;
  const shownAccess = ownShare ? access : "unknown";
  const partnerId = paired?.partnerProfile.id ?? null;

  const mySpot = spotOf(ownShare) ?? mapSpot.spot;
  const partnerSpot = useMemo<PartnerSpot | null>(() => {
    const live = spotOf(partnerShare);
    if (live) {
      return { spot: live, source: "live" };
    }
    const latestNote = notes.notes.find((note) => note.userId === partnerId);
    return latestNote
      ? {
          spot: { latitude: latestNote.latitude, longitude: latestNote.longitude },
          source: "note",
          at: latestNote.createdAt,
        }
      : null;
  }, [notes.notes, partnerId, partnerShare]);
  const halfway =
    halfwayShown && mySpot && partnerSpot ? midpointOf(mySpot, partnerSpot.spot) : null;
  const platform = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web";

  const openMaps = (url: string, fallback: string) => {
    void Linking.openURL(url).catch(() => Linking.openURL(fallback).catch(() => undefined));
  };

  const handleDirections = () => {
    if (partnerSpot) {
      openMaps(directionsUrl(partnerSpot.spot, platform), directionsUrl(partnerSpot.spot, "web"));
    }
  };

  const handleFindHalfway = () => {
    if (halfway) {
      openMaps(meetupSearchUrl(halfway, platform), meetupSearchUrl(halfway, "web"));
    }
  };

  const handleRequestLocation = () => {
    if (mapSpot.access === "denied") {
      void Linking.openSettings();
      return;
    }
    void mapSpot.request();
  };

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
      // The notice in the sheet explains it.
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

    Alert.alert("Stop sharing your live location?", undefined, [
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

  const handleDropNote = async (body: string) => {
    actions.clearActionError();
    try {
      const noteId = await actions.dropNote(body);
      setSelectedNoteId(noteId);
      confirmHaptic();
      return true;
    } catch {
      return false;
    }
  };

  const handleDeleteNote = (noteId: string) => {
    Alert.alert("Delete this note?", "It's removed from both your maps.", [
      { text: "Keep", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          if (selectedNoteId === noteId) {
            setSelectedNoteId(null);
          }
          void actions.deleteNote(noteId).catch(() => undefined);
        },
      },
    ]);
  };

  if (coupleHome.isLoading || coupleHome.state.status === "loading") {
    return (
      <Screen edges={["top"]} headerTitle="Location">
        <LoadingState label="Opening the map..." />
      </Screen>
    );
  }

  if (!paired) {
    return (
      <Screen centered edges={["top"]} headerTitle="Location">
        <EmptyState
          description="The map opens once you're both here."
          icon="navigate-outline"
          title="Your space is still opening"
        />
      </Screen>
    );
  }

  if (shares.isLoading) {
    return (
      <Screen edges={["top"]} headerTitle="Location">
        <LoadingState label="Opening the map..." />
      </Screen>
    );
  }

  if (shares.friendlyError) {
    return (
      <Screen edges={["top"]} headerTitle="Location">
        <ErrorState message={shares.friendlyError} onRetry={() => void shares.refetch()} title="Couldn't open the map" />
      </Screen>
    );
  }

  return (
    <View {...dismissKeyboardOnTap} style={styles.fill}>
      <WhereMap
        bottomInset={sheetHeight}
        halfway={halfway}
        localSpot={mapSpot.spot}
        me={{ name: myName, spot: spotOf(ownShare) }}
        notes={notes.notes}
        onSelectNote={(noteId) => {
          Keyboard.dismiss();
          setSelectedNoteId(noteId);
        }}
        ownUserId={user?.id ?? null}
        partner={{ name: partnerName, spot: spotOf(partnerShare) }}
        selectedNoteId={selectedNoteId}
        statusOverride={mySpot && partnerSpot ? apartCopy(mySpot, partnerSpot.spot) : null}
      />
      <View
        onLayout={(event) => setSheetHeight(Math.round(event.nativeEvent.layout.height))}
        ref={sheetRef}
        style={[styles.sheet, { paddingBottom: keyboardOverlap }]}
      >
        <View style={styles.handle} />
        <ScrollView
          contentContainerStyle={styles.sheetContent}
          keyboardShouldPersistTaps="handled"
          onScroll={trackScroll}
          ref={sheetScrollRef}
          scrollEventThrottle={16}
          style={{ maxHeight: Math.round(windowHeight * 0.52) }}
        >
          <BetweenUsCard
            halfwayShown={halfway !== null}
            mapAccess={mapSpot.access}
            mySpot={mySpot}
            onDirections={handleDirections}
            onFindHalfway={handleFindHalfway}
            onRequestLocation={handleRequestLocation}
            onToggleHalfway={() => setHalfwayShown((shown) => !shown)}
            partnerName={partnerName}
            partnerSpot={partnerSpot}
            partnerTimeZone={paired?.partnerProfile.timezone ?? null}
          />
          <WhereBody
            access={shownAccess}
            isDropping={actions.isDropping}
            isStarting={actions.isStarting}
            isStopping={actions.isStopping}
            myName={myName}
            notes={notes.notes}
            notice={actions.actionError}
            onAllow={() => void handleAllow()}
            onDeleteNote={handleDeleteNote}
            onDropNote={handleDropNote}
            onSelectNote={setSelectedNoteId}
            onStart={(minutes) => void handleStart(minutes)}
            onStop={handleStop}
            ownShare={ownShare}
            ownUserId={user?.id ?? null}
            partnerName={partnerName}
            partnerShare={partnerShare}
            selectedNoteId={selectedNoteId}
          />
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    backgroundColor: colors.background,
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    bottom: 0,
    boxShadow: "0px -8px 30px rgba(51, 30, 22, 0.10)",
    left: 0,
    position: "absolute",
    right: 0,
  },
  handle: {
    alignSelf: "center",
    backgroundColor: colors.borderStrong,
    borderRadius: radii.pill,
    height: 4,
    marginTop: spacing.sm,
    width: 36,
  },
  sheetContent: {
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
});
