import { useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { useLocalSearchParams } from "expo-router";

import { Entrance } from "@/components/motion";
import { useToast } from "@/components/feedback/ToastProvider";
import { useGoBack } from "@/components/navigation/useGoBack";
import {
  AppText,
  Button,
  EmptyState,
  IconButton,
  InlineMessage,
  LoadingState,
  Screen,
  SectionHeader,
} from "@/components/ui";
import { FocusedInputRevealProvider, useFocusedInputReveal } from "@/components/ui/useFocusedInputReveal";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { SongPicker } from "@/features/music/components/SongPicker";
import { useInviteToListen } from "@/features/music/hooks/useMusicActions";
import { useSongPicks } from "@/features/music/hooks/useSongPicks";
import { formatPlayback, parseYouTubeId, youtubeWatchUrl } from "@/features/music/logic";
import {
  ListenPlayerSlot,
  useClaimListenScreen,
  useListenSession,
} from "@/features/music/session/ListenSessionProvider";
import type { ListenState, SongPick } from "@/features/music/types";
import { toMusicActionMessage } from "@/lib/errors/musicErrorMessages";
import { colors, radii, spacing } from "@/theme/tokens";

const SKIP_SECONDS = 10;

function inviteToast(outcome: string, partnerName: string) {
  switch (outcome) {
    case "sent":
      return { tone: "success" as const, title: "Invitation sent", message: `We let ${partnerName} know you're listening.` };
    case "already_invited":
      return { tone: "info" as const, title: "Already on its way", message: `${partnerName} was invited a few minutes ago.` };
    case "quiet_hours":
      return { tone: "info" as const, title: `It's quiet hours for ${partnerName}`, message: "We didn't wake them." };
    default:
      return {
        tone: "info" as const,
        title: `${partnerName} has these notifications off`,
        message: "They'll join you whenever they open Listen together.",
      };
  }
}

function uniqueSongs(picks: SongPick[]) {
  const seen = new Set<string>();
  return picks.filter((pick) => {
    if (seen.has(pick.videoId)) {
      return false;
    }
    seen.add(pick.videoId);
    return true;
  });
}

function errorCopy(code: number) {
  if (code === 101 || code === 150 || code === 153) {
    return "This video's owner doesn't let it play inside other apps. Try another version, or open it in YouTube.";
  }
  if (code === 2 || code === 100) {
    return "That video isn't available any more.";
  }
  return "YouTube couldn't play this one.";
}

/**
 * The player itself lives in ListenSessionProvider so the music keeps playing when this screen
 * closes. This screen is the big view of it: a spot for the video, plus the controls.
 */
export function ListenTogetherScreen() {
  useClaimListenScreen();
  const goBack = useGoBack("/(couple)/music");
  const toast = useToast();
  const params = useLocalSearchParams<{ videoId?: string; title?: string }>();
  const coupleHome = useCoupleHome();
  const paired = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = paired?.partnerProfile.display_name ?? "Your partner";
  const songs = useSongPicks(paired?.couple.id);
  const invite = useInviteToListen();
  const session = useListenSession();
  const { playback, playerError, stuck, act, begin, preview, nudge, getTime, stop } = session;

  const paramVideoId = typeof params.videoId === "string" ? parseYouTubeId(params.videoId) : null;
  const fallbackSong = songs.picks[0] ?? null;
  const startSong = paramVideoId
    ? { videoId: paramVideoId, title: typeof params.title === "string" ? params.title : "A song for you two" }
    : fallbackSong
      ? { videoId: fallbackSong.videoId, title: fallbackSong.title }
      : null;
  // Until the song is loaded into the player (a moment after opening), show it as paused.
  const shown: ListenState | null =
    session.shown ?? (startSong ? { ...startSong, playing: false, position: 0, at: 0, by: "" } : null);
  const startVideoId = startSong?.videoId ?? null;
  const startTitle = startSong?.title ?? null;

  const [pickingSong, setPickingSong] = useState(false);
  const moreScrollRef = useRef<ScrollView>(null);
  const { reveal, trackScroll } = useFocusedInputReveal(moreScrollRef);
  const handledParamRef = useRef<string | null>(null);

  // Opening the screen loads its song unless music is already playing. A song chosen from the
  // Music screen is cued up (not played) on this phone, as before.
  useEffect(() => {
    if (!startVideoId || !startTitle) {
      return;
    }
    const song = { videoId: startVideoId, title: startTitle };
    if (paramVideoId && handledParamRef.current !== paramVideoId) {
      handledParamRef.current = paramVideoId;
      preview(song);
      return;
    }
    begin(song);
  }, [begin, paramVideoId, preview, startTitle, startVideoId]);

  const handleInvite = () => {
    invite.mutate(shown?.title ?? null, {
      onSuccess: (outcome) => toast.show(inviteToast(outcome, partnerName)),
      onError: (error) =>
        toast.show({ tone: "warning", title: "Couldn't send the invitation", message: toMusicActionMessage(error) }),
    });
  };

  const handleStop = () => {
    stop();
    goBack();
  };

  const backProps = { backLabel: "Back to Music", onBack: goBack };

  if (coupleHome.isLoading || (!paramVideoId && !shown && songs.isLoading)) {
    return (
      <Screen centered {...backProps}>
        <LoadingState label="Getting the music ready..." />
      </Screen>
    );
  }

  if (!paired) {
    return (
      <Screen centered {...backProps}>
        <EmptyState description="Music opens once you're both here." icon="musical-notes-outline" title="Not yet" />
      </Screen>
    );
  }

  if (!shown) {
    return (
      <Screen {...backProps} eyebrow="🎧  Listen together" scroll title="Pick a song first">
        <SongPicker onSubmit={(song) => act({ ...song, position: 0, playing: true })} submitLabel="Play it for both of us" />
      </Screen>
    );
  }

  const otherSongs = uniqueSongs(songs.picks).filter((pick) => pick.videoId !== shown.videoId).slice(0, 8);
  const presence =
    session.channelStatus === "connecting"
      ? "Connecting..."
      : session.channelStatus === "unavailable"
        ? "Listen together can't connect right now. You can still listen here."
        : session.partnerHere
          ? `${partnerName} is listening with you`
          : `${partnerName} isn't here yet`;

  return (
    <Screen {...backProps} eyebrow="🎧  Listen together" testID="listen-together" title={shown.title}>
      <View style={styles.playerCard}>
        <ListenPlayerSlot />
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${playback.duration > 0 ? Math.min(100, (playback.time / playback.duration) * 100) : 0}%` },
            ]}
          />
        </View>
        <View style={styles.timeRow}>
          <AppText color="textSecondary" variant="caption">
            {formatPlayback(playback.time)}
          </AppText>
          <AppText color="textSecondary" variant="caption">
            {playback.duration > 0 ? formatPlayback(playback.duration) : "--:--"}
          </AppText>
        </View>
        <View style={styles.controls}>
          <IconButton
            accessibilityLabel={`Back ${SKIP_SECONDS} seconds`}
            icon="play-back"
            onPress={() => act({ position: Math.max(0, getTime() - SKIP_SECONDS) })}
            size={48}
            variant="surface"
          />
          <IconButton
            accessibilityLabel={shown.playing ? "Pause for both of you" : "Play for both of you"}
            icon={shown.playing ? "pause" : "play"}
            iconSize={32}
            onPress={() => act({ playing: !shown.playing })}
            size={68}
            testID="listen-play-pause"
            variant="primary"
          />
          <IconButton
            accessibilityLabel={`Forward ${SKIP_SECONDS} seconds`}
            icon="play-forward"
            onPress={() => act({ position: getTime() + SKIP_SECONDS })}
            size={48}
            variant="surface"
          />
        </View>
        {stuck && !playerError ? (
          <Button icon="volume-high" onPress={nudge} testID="listen-tap-to-start" title="Tap to start listening" variant="secondary" />
        ) : null}
        {playerError !== null ? (
          <>
            <InlineMessage message={errorCopy(playerError)} tone="warning" />
            <Button
              icon="logo-youtube"
              onPress={() => void Linking.openURL(youtubeWatchUrl(shown.videoId, getTime()))}
              size="sm"
              title="Open in YouTube"
              variant="ghost"
            />
          </>
        ) : null}
      </View>

      <FocusedInputRevealProvider value={reveal}>
        <ScrollView
          contentContainerStyle={styles.more}
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
          keyboardShouldPersistTaps="handled"
          onScroll={trackScroll}
          ref={moreScrollRef}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
          style={styles.moreScroll}
        >
          <Entrance>
            <View style={styles.presence}>
              <View style={[styles.dot, session.partnerHere ? styles.dotHere : null]} />
              <AppText style={styles.presenceText} variant="label">
                {presence}
              </AppText>
              {session.channelStatus === "connected" && !session.partnerHere ? (
                <Button loading={invite.isPending} onPress={handleInvite} size="sm" testID="listen-invite" title="Invite" variant="secondary" />
              ) : null}
            </View>
          </Entrance>

          <Entrance index={1}>
            <SectionHeader title="Play something else" />
            {otherSongs.length > 0 ? (
              <ScrollView contentContainerStyle={styles.chips} horizontal showsHorizontalScrollIndicator={false}>
                {otherSongs.map((pick) => (
                  <Pressable
                    accessibilityRole="button"
                    key={pick.videoId}
                    onPress={() => act({ videoId: pick.videoId, title: pick.title, position: 0, playing: true })}
                    style={({ pressed }) => [styles.chip, pressed ? styles.chipPressed : null]}
                  >
                    <AppText color="primaryStrong" numberOfLines={1} style={styles.chipText} variant="label">
                      {pick.title}
                    </AppText>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
            {pickingSong ? (
              <SongPicker
                onCancel={() => setPickingSong(false)}
                onSubmit={(song) => {
                  setPickingSong(false);
                  act({ videoId: song.videoId, title: song.title, position: 0, playing: true });
                }}
                submitLabel="Play it for both of us"
              />
            ) : (
              <Button icon="link" onPress={() => setPickingSong(true)} size="sm" title="Paste a YouTube link" variant="ghost" />
            )}
          </Entrance>

          <Button icon="stop-circle-outline" onPress={handleStop} size="sm" testID="listen-stop" title="Stop listening" variant="ghost" />
        </ScrollView>
      </FocusedInputRevealProvider>
    </Screen>
  );
}

const styles = StyleSheet.create({
  playerCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
    overflow: "hidden",
    paddingBottom: spacing.lg,
  },
  progressTrack: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    height: 4,
    marginHorizontal: spacing.lg,
    overflow: "hidden",
  },
  progressFill: {
    backgroundColor: colors.primary,
    height: 4,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: spacing.lg,
    marginTop: -spacing.sm,
  },
  controls: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xl,
    justifyContent: "center",
  },
  moreScroll: {
    flex: 1,
  },
  more: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  presence: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
  },
  presenceText: {
    flex: 1,
  },
  dot: {
    backgroundColor: colors.borderStrong,
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  dotHere: {
    backgroundColor: colors.success,
  },
  chips: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  chip: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    maxWidth: 220,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipPressed: {
    backgroundColor: "#F1D7D1",
  },
  chipText: {
    flexShrink: 1,
  },
});
