import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { useKeepAwake } from "expo-keep-awake";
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
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { SongPicker } from "@/features/music/components/SongPicker";
import { YouTubePlayer, type PlayerStatus, type YouTubePlayerHandle } from "@/features/music/components/YouTubePlayer";
import { useListenTogetherChannel } from "@/features/music/hooks/useListenTogetherChannel";
import { useInviteToListen } from "@/features/music/hooks/useMusicActions";
import { useSongPicks } from "@/features/music/hooks/useSongPicks";
import { expectedPosition, formatPlayback, needsResync, parseYouTubeId, youtubeWatchUrl } from "@/features/music/logic";
import type { ListenState, SongPick } from "@/features/music/types";
import { toMusicActionMessage } from "@/lib/errors/musicErrorMessages";
import { colors, radii, spacing } from "@/theme/tokens";

const HEARTBEAT_MS = 5_000;
const SKIP_SECONDS = 10;
// Some phones block sound that starts without a tap; after this long we offer one.
const STUCK_AFTER_MS = 2_500;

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

export function ListenTogetherScreen() {
  useKeepAwake();
  const goBack = useGoBack("/(couple)/music");
  const toast = useToast();
  const params = useLocalSearchParams<{ videoId?: string; title?: string }>();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const coupleHome = useCoupleHome();
  const paired = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = paired?.partnerProfile.display_name ?? "Your partner";
  const songs = useSongPicks(paired?.couple.id);
  const invite = useInviteToListen();

  const paramVideoId = typeof params.videoId === "string" ? parseYouTubeId(params.videoId) : null;
  const fallbackSong = songs.picks[0] ?? null;
  const startSong = paramVideoId
    ? { videoId: paramVideoId, title: typeof params.title === "string" ? params.title : "A song for you two" }
    : fallbackSong
      ? { videoId: fallbackSong.videoId, title: fallbackSong.title }
      : null;

  const playerRef = useRef<YouTubePlayerHandle>(null);
  const readyRef = useRef(false);
  const loadedVideoRef = useRef<string | null>(null);
  const pendingRef = useRef<{ state: ListenState; offset: number } | null>(null);
  const timeRef = useRef(0);
  const activeRef = useRef(false);
  const [current, setCurrent] = useState<ListenState | null>(null);
  const currentRef = useRef<ListenState | null>(null);
  const [playback, setPlayback] = useState({ time: 0, duration: 0 });
  const [playerStatus, setPlayerStatus] = useState<PlayerStatus>("loading");
  const [playerError, setPlayerError] = useState<number | null>(null);
  const [stuck, setStuck] = useState(false);
  const [pickingSong, setPickingSong] = useState(false);

  const shown = current ?? (startSong ? { ...startSong, playing: false, position: 0, at: 0, by: "" } : null);

  const remember = useCallback((state: ListenState) => {
    currentRef.current = state;
    setCurrent(state);
  }, []);

  const apply = useCallback((state: ListenState, offset: number) => {
    const player = playerRef.current;
    if (!player || !readyRef.current) {
      pendingRef.current = { state, offset };
      return;
    }
    const target = expectedPosition(state, Date.now(), offset);
    if (loadedVideoRef.current !== state.videoId) {
      loadedVideoRef.current = state.videoId;
      timeRef.current = target;
      setPlayerError(null);
      player.load(state.videoId, target, state.playing);
      return;
    }
    if (needsResync(timeRef.current, target)) {
      player.seekTo(target);
    }
    if (state.playing) {
      player.play();
    } else {
      player.pause();
    }
  }, []);

  const getSnapshot = useCallback((): ListenState | null => {
    const state = currentRef.current;
    if (!activeRef.current || !state) {
      return null;
    }
    return { ...state, position: timeRef.current, at: Date.now() };
  }, []);

  // Filled in below, once the channel exists; the channel calls it for every partner update.
  const onRemoteRef = useRef<(state: ListenState) => void>(() => undefined);
  const onState = useCallback((state: ListenState) => onRemoteRef.current(state), []);
  const channel = useListenTogetherChannel(paired?.couple.id, userId, { getSnapshot, onState });
  const { broadcast, requestSync, getClockOffset } = channel;

  useEffect(() => {
    onRemoteRef.current = (state) => {
      activeRef.current = true;
      remember(state);
      apply(state, getClockOffset());
    };
  }, [apply, getClockOffset, remember]);

  const act = (changes: Partial<ListenState>) => {
    const videoId = changes.videoId ?? shown?.videoId;
    const title = changes.title ?? shown?.title;
    if (!videoId || !title || !userId) {
      return;
    }
    const next: ListenState = {
      playing: shown?.playing ?? false,
      position: timeRef.current,
      ...changes,
      videoId,
      title,
      at: Date.now(),
      by: userId,
    };
    activeRef.current = true;
    remember(next);
    apply(next, 0);
    broadcast(next);
  };

  // Whoever acted last reports where they are, so a phone that buffered catches up.
  useEffect(() => {
    if (!current?.playing || current.by !== userId) {
      return;
    }
    const timer = setInterval(() => {
      const snapshot = getSnapshot();
      if (snapshot) {
        broadcast(snapshot);
      }
    }, HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [broadcast, current?.by, current?.playing, getSnapshot, userId]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        requestSync();
      }
    });
    return () => subscription.remove();
  }, [requestSync]);

  useEffect(() => {
    if (!current?.playing || playerStatus === "playing") {
      return;
    }
    const timer = setTimeout(() => setStuck(true), STUCK_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setStuck(false);
    };
  }, [current?.playing, current?.at, playerStatus]);

  const handleReady = (videoId: string) => {
    readyRef.current = true;
    loadedVideoRef.current = videoId;
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) {
      apply(pending.state, pending.offset);
    }
  };

  const handleStatus = (status: PlayerStatus) => {
    setPlayerStatus(status);
    const state = currentRef.current;
    if (status === "ended" && state?.playing) {
      remember({ ...state, playing: false, position: 0, at: Date.now() });
    }
  };

  const handleInvite = () => {
    invite.mutate(shown?.title ?? null, {
      onSuccess: (outcome) => toast.show(inviteToast(outcome, partnerName)),
      onError: (error) =>
        toast.show({ tone: "warning", title: "Couldn't send the invitation", message: toMusicActionMessage(error) }),
    });
  };

  const backProps = { backLabel: "Back to Music", onBack: goBack };

  if (coupleHome.isLoading || (!paramVideoId && songs.isLoading)) {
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
    channel.status === "connecting"
      ? "Connecting..."
      : channel.status === "unavailable"
        ? "Listen together can't connect right now. You can still listen here."
        : channel.partnerHere
          ? `${partnerName} is listening with you`
          : `${partnerName} isn't here yet`;

  return (
    <Screen {...backProps} eyebrow="🎧  Listen together" scroll testID="listen-together" title={shown.title}>
      <Entrance>
        <View style={styles.playerCard}>
          <YouTubePlayer
            initialVideoId={shown.videoId}
            onError={setPlayerError}
            onReady={handleReady}
            onStatus={handleStatus}
            onTime={(time, duration) => {
              timeRef.current = time;
              setPlayback({ time, duration });
            }}
            ref={playerRef}
          />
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
              onPress={() => act({ position: Math.max(0, timeRef.current - SKIP_SECONDS) })}
              size={48}
              variant="surface"
            />
            <IconButton
              accessibilityLabel={shown.playing ? "Pause for both of you" : "Play for both of you"}
              icon={shown.playing ? "pause" : "play"}
              onPress={() => act({ playing: !shown.playing })}
              size={68}
              testID="listen-play-pause"
              variant="inverse"
            />
            <IconButton
              accessibilityLabel={`Forward ${SKIP_SECONDS} seconds`}
              icon="play-forward"
              onPress={() => act({ position: timeRef.current + SKIP_SECONDS })}
              size={48}
              variant="surface"
            />
          </View>
          {stuck && !playerError ? (
            <Button
              icon="volume-high"
              onPress={() => {
                if (currentRef.current) {
                  apply(currentRef.current, currentRef.current.by === userId ? 0 : getClockOffset());
                }
                playerRef.current?.play();
              }}
              testID="listen-tap-to-start"
              title="Tap to start listening"
              variant="secondary"
            />
          ) : null}
          {playerError !== null ? (
            <>
              <InlineMessage message={errorCopy(playerError)} tone="warning" />
              <Button
                icon="logo-youtube"
                onPress={() => void Linking.openURL(youtubeWatchUrl(shown.videoId, timeRef.current))}
                size="sm"
                title="Open in YouTube"
                variant="ghost"
              />
            </>
          ) : null}
        </View>
      </Entrance>

      <Entrance index={1}>
        <View style={styles.presence}>
          <View style={[styles.dot, channel.partnerHere ? styles.dotHere : null]} />
          <AppText style={styles.presenceText} variant="label">
            {presence}
          </AppText>
          {channel.status === "connected" && !channel.partnerHere ? (
            <Button loading={invite.isPending} onPress={handleInvite} size="sm" testID="listen-invite" title="Invite" variant="secondary" />
          ) : null}
        </View>
        <AppText color="textTertiary" style={styles.keepOpen} variant="caption">
          {"Keep Tara open while you listen. Play, pause and skip move for both of you."}
        </AppText>
      </Entrance>

      <Entrance index={2}>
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
  keepOpen: {
    marginTop: spacing.sm,
    textAlign: "center",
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
