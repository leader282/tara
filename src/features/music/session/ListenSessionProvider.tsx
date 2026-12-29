import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AppState, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useFocusEffect, useRouter } from "expo-router";

import { Icon } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { YouTubePlayer, type PlayerStatus, type YouTubePlayerHandle } from "@/features/music/components/YouTubePlayer";
import { useListenTogetherChannel, type ListenChannelStatus } from "@/features/music/hooks/useListenTogetherChannel";
import { expectedPosition, needsResync } from "@/features/music/logic";
import type { ListenState } from "@/features/music/types";
import { colors, radii, spacing } from "@/theme/tokens";

/**
 * Listen together keeps playing when you leave its screen.
 *
 * The YouTube player lives in a WebView, and a WebView stops the moment its screen is closed. So the
 * player, the realtime channel and the playback state live here, above every couple screen. On the
 * Listen together screen the player is drawn over a slot the screen reserves; everywhere else it
 * shrinks into a small player in the corner, with play, pause, open and stop.
 *
 * YouTube only allows playback while its player is on screen, so it pauses on this phone when Tara
 * leaves the foreground, and never shrinks below YouTube's 200×200 minimum. Nothing may cover it
 * either, so a tap on the video reaches YouTube and Tara shares the play or pause that follows.
 */

const HEARTBEAT_MS = 5_000;
// Some phones block sound that starts without a tap; after this long we offer one.
const STUCK_AFTER_MS = 2_500;
// The slide-in of the Listen together screen, so the player doesn't appear before it's in place.
const SCREEN_TRANSITION_MS = 450;
const KEEP_AWAKE_TAG = "tara-listen-together";
// A play or pause this soon after a touch on the video was asked for by that touch.
const TAP_WINDOW_MS = 2_000;

const MINI_WIDTH = 200;
const MINI_VIDEO_HEIGHT = 200;
const MINI_BAR_HEIGHT = 40;
// Clears the tab bar on the screens that have one.
const MINI_BOTTOM_OFFSET = 76;

type Song = { videoId: string; title: string };
type WindowRect = { x: number; y: number; width: number; height: number };

export type ListenSession = {
  /** A song is loaded, so the player exists and may be playing. */
  isOpen: boolean;
  /** What is playing, paused, or about to be: null before any song. */
  shown: ListenState | null;
  playback: { time: number; duration: number };
  playerStatus: PlayerStatus;
  playerError: number | null;
  stuck: boolean;
  channelStatus: ListenChannelStatus;
  partnerHere: boolean;
  userId: string | null;
  /** Loads a song, unless something is already loaded. Nothing is shared with the partner. */
  begin: (song: Song) => void;
  /** Cues up a different song on this phone only. */
  preview: (song: Song) => void;
  /** Plays, pauses, seeks or changes song here and on the partner's phone. */
  act: (changes: Partial<ListenState>) => void;
  /** The "Tap to start listening" button, for phones that block sound without a tap. */
  nudge: () => void;
  getTime: () => number;
  /** Ends listening on this phone. */
  stop: () => void;
};

type SlotControls = {
  claimSlot: () => () => void;
  setSlotReady: (ready: boolean) => void;
  reportSlot: (rect: WindowRect) => void;
};

const SessionContext = createContext<ListenSession | null>(null);
const SlotContext = createContext<SlotControls | null>(null);

function isAppOnScreen() {
  return AppState.currentState !== "background" && AppState.currentState !== "inactive";
}

export function useListenSession(): ListenSession {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error("useListenSession needs a ListenSessionProvider");
  }
  return value;
}

type ProviderProps = PropsWithChildren<{ coupleId: string | null }>;

export function ListenSessionProvider({ coupleId, children }: ProviderProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [song, setSong] = useState<Song | null>(null);
  const songRef = useRef<Song | null>(null);
  const playerRef = useRef<YouTubePlayerHandle>(null);
  const readyRef = useRef(false);
  const loadedVideoRef = useRef<string | null>(null);
  const pendingRef = useRef<{ state: ListenState; offset: number } | null>(null);
  const timeRef = useRef(0);
  const activeRef = useRef(false);
  const currentRef = useRef<ListenState | null>(null);
  const [current, setCurrent] = useState<ListenState | null>(null);
  const [playback, setPlayback] = useState({ time: 0, duration: 0 });
  const [playerStatus, setPlayerStatus] = useState<PlayerStatus>("loading");
  const [playerError, setPlayerError] = useState<number | null>(null);
  const [stuck, setStuck] = useState(false);
  const touchedAtRef = useRef(0);

  const [slotWanted, setSlotWanted] = useState(false);
  const [slotReady, setSlotReady] = useState(false);
  const [slotRect, setSlotRect] = useState<WindowRect | null>(null);
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const rootRef = useRef<View>(null);

  const shown: ListenState | null =
    current ?? (song ? { ...song, playing: false, position: 0, at: 0, by: "" } : null);
  const shownRef = useRef(shown);
  useEffect(() => {
    shownRef.current = shown;
  });

  const ensureSong = useCallback((next: Song) => {
    if (!songRef.current) {
      songRef.current = next;
      setSong(next);
    }
  }, []);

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
    const play = state.playing && isAppOnScreen();
    if (loadedVideoRef.current !== state.videoId) {
      loadedVideoRef.current = state.videoId;
      timeRef.current = target;
      setPlayerError(null);
      player.load(state.videoId, target, play);
      return;
    }
    if (needsResync(timeRef.current, target)) {
      player.seekTo(target);
    }
    if (play) {
      player.play();
    } else {
      player.pause();
    }
  }, []);

  const getSnapshot = useCallback((): ListenState | null => {
    const state = currentRef.current;
    // A phone that paused because Tara left the screen has nothing to tell the partner.
    if (!activeRef.current || !state || !isAppOnScreen()) {
      return null;
    }
    return { ...state, position: timeRef.current, at: Date.now() };
  }, []);

  // Filled in below, once the channel exists; the channel calls it for every partner update.
  const onRemoteRef = useRef<(state: ListenState) => void>(() => undefined);
  const onState = useCallback((state: ListenState) => onRemoteRef.current(state), []);
  // Joined while a song is loaded, or while the Listen together screen is open so the partner can see you're here.
  const channelOn = Boolean(coupleId) && (song !== null || slotWanted);
  const channel = useListenTogetherChannel(channelOn ? coupleId : null, userId, { getSnapshot, onState });
  const { broadcast, requestSync, getClockOffset } = channel;

  useEffect(() => {
    onRemoteRef.current = (state) => {
      ensureSong({ videoId: state.videoId, title: state.title });
      activeRef.current = true;
      remember(state);
      apply(state, getClockOffset());
    };
  }, [apply, ensureSong, getClockOffset, remember]);

  const act = useCallback(
    (changes: Partial<ListenState>) => {
      const base = shownRef.current;
      const videoId = changes.videoId ?? base?.videoId;
      const title = changes.title ?? base?.title;
      if (!videoId || !title || !userId) {
        return;
      }
      ensureSong({ videoId, title });
      const next: ListenState = {
        playing: base?.playing ?? false,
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
    },
    [apply, broadcast, ensureSong, remember, userId]
  );

  const begin = useCallback((next: Song) => ensureSong(next), [ensureSong]);

  const preview = useCallback(
    (next: Song) => {
      if (!songRef.current) {
        ensureSong(next);
        return;
      }
      if (currentRef.current?.videoId === next.videoId || (!currentRef.current && songRef.current.videoId === next.videoId)) {
        return;
      }
      const state: ListenState = { ...next, playing: false, position: 0, at: Date.now(), by: userId ?? "" };
      remember(state);
      apply(state, 0);
    },
    [apply, ensureSong, remember, userId]
  );

  const nudge = useCallback(() => {
    const state = currentRef.current;
    if (state) {
      apply(state, state.by === userId ? 0 : getClockOffset());
    }
    playerRef.current?.play();
  }, [apply, getClockOffset, userId]);

  const stop = useCallback(() => {
    songRef.current = null;
    currentRef.current = null;
    readyRef.current = false;
    loadedVideoRef.current = null;
    pendingRef.current = null;
    timeRef.current = 0;
    activeRef.current = false;
    setSong(null);
    setCurrent(null);
    setPlayback({ time: 0, duration: 0 });
    setPlayerStatus("loading");
    setPlayerError(null);
    setStuck(false);
  }, []);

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

  const partnerHereRef = useRef(channel.partnerHere);
  useEffect(() => {
    partnerHereRef.current = channel.partnerHere;
  }, [channel.partnerHere]);

  useEffect(() => {
    if (!channelOn) {
      return;
    }
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        playerRef.current?.pause();
        return;
      }
      const state = currentRef.current;
      if (state?.playing) {
        if (partnerHereRef.current) {
          // Their player carried on, so catch up with it.
          apply(state, state.by === userId ? 0 : getClockOffset());
        } else {
          // Listening alone: carry on from where this phone paused.
          const resumed = { ...state, position: timeRef.current, at: Date.now() };
          remember(resumed);
          apply(resumed, 0);
        }
      }
      requestSync();
    });
    return () => subscription.remove();
  }, [apply, channelOn, getClockOffset, remember, requestSync, userId]);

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

  // The screen stays on while music plays: it would stop if the screen turned off.
  const playing = Boolean(current?.playing);
  useEffect(() => {
    if (!playing) {
      return;
    }
    void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
    return () => {
      void deactivateKeepAwake(KEEP_AWAKE_TAG);
    };
  }, [playing]);

  const handleReady = useCallback(
    (videoId: string) => {
      readyRef.current = true;
      loadedVideoRef.current = videoId;
      const pending = pendingRef.current;
      pendingRef.current = null;
      if (pending) {
        apply(pending.state, pending.offset);
      }
    },
    [apply]
  );

  const handleStatus = useCallback(
    (status: PlayerStatus) => {
      setPlayerStatus(status);
      const state = currentRef.current;
      if (
        (status === "playing" || status === "paused") &&
        Date.now() - touchedAtRef.current < TAP_WINDOW_MS &&
        isAppOnScreen()
      ) {
        touchedAtRef.current = 0;
        const playing = status === "playing";
        if (playing !== Boolean(state?.playing)) {
          act({ playing });
        }
        return;
      }
      if (status === "ended" && state?.playing) {
        remember({ ...state, playing: false, position: 0, at: Date.now() });
        return;
      }
      // A load that was already under way can start after Tara has left the screen.
      if (status === "playing" && !isAppOnScreen()) {
        playerRef.current?.pause();
      }
    },
    [act, remember]
  );

  const handleTouch = useCallback(() => {
    touchedAtRef.current = Date.now();
  }, []);

  const handleTime = useCallback((time: number, duration: number) => {
    timeRef.current = time;
    setPlayback({ time, duration });
  }, []);

  const getTime = useCallback(() => timeRef.current, []);

  const session = useMemo<ListenSession>(
    () => ({
      isOpen: song !== null,
      shown,
      playback,
      playerStatus,
      playerError,
      stuck,
      channelStatus: channel.status,
      partnerHere: channel.partnerHere,
      userId,
      begin,
      preview,
      act,
      nudge,
      getTime,
      stop,
    }),
    // `shown` is derived from `song` and `current`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [song, current, playback, playerStatus, playerError, stuck, channel.status, channel.partnerHere, userId, begin, preview, act, nudge, getTime, stop]
  );

  const slotControls = useMemo<SlotControls>(
    () => ({
      claimSlot: () => {
        setSlotWanted(true);
        return () => {
          setSlotWanted(false);
          setSlotReady(false);
          setSlotRect(null);
        };
      },
      setSlotReady,
      reportSlot: (rect) =>
        setSlotRect((previous) =>
          previous &&
          previous.x === rect.x &&
          previous.y === rect.y &&
          previous.width === rect.width &&
          previous.height === rect.height
            ? previous
            : rect
        ),
    }),
    []
  );

  const measureRoot = useCallback(() => {
    rootRef.current?.measureInWindow((x, y) => {
      setOrigin((previous) => (previous.x === x && previous.y === y ? previous : { x, y }));
    });
  }, []);

  const inSlot = slotWanted && slotReady && slotRect !== null;
  const miniBottom = insets.bottom + MINI_BOTTOM_OFFSET;
  const playerBoxStyle = inSlot
    ? {
        left: slotRect.x - origin.x,
        top: slotRect.y - origin.y,
        width: slotRect.width,
        height: slotRect.height,
        borderTopLeftRadius: radii.lg - 1,
        borderTopRightRadius: radii.lg - 1,
      }
    : {
        right: spacing.md,
        bottom: miniBottom + MINI_BAR_HEIGHT,
        width: MINI_WIDTH,
        height: MINI_VIDEO_HEIGHT,
        borderTopLeftRadius: radii.md,
        borderTopRightRadius: radii.md,
        // Out of sight while the Listen together screen is sliding in, but still playing.
        opacity: slotWanted ? 0 : 1,
      };
  const showMini = song !== null && !slotWanted;

  return (
    <SessionContext.Provider value={session}>
      <SlotContext.Provider value={slotControls}>
        {children}
        {song ? (
          <View collapsable={false} onLayout={measureRoot} pointerEvents="box-none" ref={rootRef} style={StyleSheet.absoluteFill}>
            <View
              // Invisible while the screen slides in, so it shouldn't take touches then.
              pointerEvents={!inSlot && slotWanted ? "none" : "auto"}
              style={[styles.playerBox, playerBoxStyle]}
            >
              <YouTubePlayer
                initialVideoId={song.videoId}
                onError={setPlayerError}
                onReady={handleReady}
                onStatus={handleStatus}
                onTime={handleTime}
                onTouch={handleTouch}
                ref={playerRef}
              />
            </View>
            {showMini ? (
              <View style={[styles.mini, { bottom: miniBottom }]}>
                <View style={styles.miniBar}>
                  <Pressable
                    accessibilityLabel={shown?.playing ? "Pause for both of you" : "Play for both of you"}
                    accessibilityRole="button"
                    hitSlop={6}
                    onPress={() => act({ playing: !shown?.playing })}
                    style={styles.miniButton}
                    testID="listen-mini-play-pause"
                  >
                    <Icon color="inkText" name={shown?.playing ? "pause" : "play"} size={20} />
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Open Listen together"
                    accessibilityRole="button"
                    hitSlop={6}
                    onPress={() => router.push("/(couple)/music/listen")}
                    style={styles.miniButton}
                  >
                    <Icon color="inkText" name="expand-outline" size={20} />
                  </Pressable>
                  <Pressable
                    accessibilityLabel="Stop listening"
                    accessibilityRole="button"
                    hitSlop={6}
                    onPress={stop}
                    style={styles.miniButton}
                    testID="listen-mini-stop"
                  >
                    <Icon color="inkText" name="close" size={20} />
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
      </SlotContext.Provider>
    </SessionContext.Provider>
  );
}

/** Call from the Listen together screen: it's open, so the partner sees you here and the player moves into the screen. */
export function useClaimListenScreen() {
  const controls = useContext(SlotContext);
  // On focus, not mount: a screen pushed on top must move the player to the corner, not hide it.
  useFocusEffect(useCallback(() => controls?.claimSlot(), [controls]));
}

/**
 * Reserves the spot on the Listen together screen where the player is drawn. The player waits until
 * the screen has finished sliding in, and keeps following the slot if the layout moves.
 */
export function ListenPlayerSlot() {
  const controls = useContext(SlotContext);
  const viewRef = useRef<View>(null);

  const measure = useCallback(() => {
    viewRef.current?.measureInWindow((x, y, width, height) => {
      if (width > 0 && height > 0) {
        controls?.reportSlot({ x, y, width, height });
      }
    });
  }, [controls]);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => {
        measure();
        controls?.setSlotReady(true);
      }, SCREEN_TRANSITION_MS);
      return () => {
        clearTimeout(timer);
        controls?.setSlotReady(false);
      };
    }, [controls, measure])
  );

  useEffect(() => {
    const timer = setInterval(measure, 500);
    return () => clearInterval(timer);
  }, [measure]);

  return <View collapsable={false} onLayout={measure} ref={viewRef} style={styles.slot} testID="listen-player-slot" />;
}

const styles = StyleSheet.create({
  slot: {
    // Taller than 16:9 so the player stays at least 200 high on a narrow phone.
    aspectRatio: 3 / 2,
    backgroundColor: "#000",
    width: "100%",
  },
  playerBox: {
    backgroundColor: "#000",
    overflow: "hidden",
    position: "absolute",
  },
  mini: {
    position: "absolute",
    right: spacing.md,
    width: MINI_WIDTH,
  },
  miniBar: {
    alignItems: "center",
    backgroundColor: colors.ink,
    borderBottomLeftRadius: radii.md,
    borderBottomRightRadius: radii.md,
    flexDirection: "row",
    height: MINI_BAR_HEIGHT,
    justifyContent: "space-around",
  },
  miniButton: {
    alignItems: "center",
    height: MINI_BAR_HEIGHT,
    justifyContent: "center",
    width: 48,
  },
});
