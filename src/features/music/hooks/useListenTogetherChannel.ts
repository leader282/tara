import { useCallback, useEffect, useRef, useState } from "react";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { z } from "zod";

import { clockOffsetFrom } from "@/features/music/logic";
import type { ListenState } from "@/features/music/types";
import { supabase } from "@/lib/supabase/client";

export type ListenChannelStatus = "connecting" | "connected" | "unavailable";

const statePayloadSchema = z.object({
  from: z.string(),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  title: z.string().max(200),
  playing: z.boolean(),
  position: z.number().min(0),
  at: z.number(),
  by: z.string(),
});

const pingSchema = z.object({ from: z.string(), sentAt: z.number() });
const pongSchema = z.object({ from: z.string(), to: z.string(), sentAt: z.number(), partnerAt: z.number() });
const helloSchema = z.object({ from: z.string() });

type Options = {
  /** What this phone is playing right now, for a partner who just joined. Null before anything plays. */
  getSnapshot: () => ListenState | null;
  /** The partner played, paused, seeked, changed song, or answered a hello. */
  onState: (state: ListenState) => void;
};

/**
 * Both partners join listen-together:<couple id>, a private Realtime channel only the couple can
 * use. Presence says who has the player open; broadcasts carry play, pause, seek and song changes.
 * Nothing is stored.
 */
export function useListenTogetherChannel(
  coupleId: string | null | undefined,
  userId: string | null | undefined,
  { getSnapshot, onState }: Options
) {
  const [status, setStatus] = useState<ListenChannelStatus>("connecting");
  const [partnerHere, setPartnerHere] = useState(false);
  const clockOffsetRef = useRef(0);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const snapshotRef = useRef(getSnapshot);
  const onStateRef = useRef(onState);
  const partnerHereRef = useRef(false);

  useEffect(() => {
    snapshotRef.current = getSnapshot;
    onStateRef.current = onState;
  }, [getSnapshot, onState]);

  useEffect(() => {
    if (!coupleId || !userId) {
      return;
    }

    const channel = supabase.channel(`listen-together:${coupleId}`, {
      config: { private: true, broadcast: { self: false }, presence: { key: userId } },
    });
    const send = (event: string, payload: Record<string, unknown>) =>
      void channel.send({ type: "broadcast", event, payload: { from: userId, ...payload } });
    const ping = () => send("ping", { sentAt: Date.now() });

    channel
      .on("presence", { event: "sync" }, () => {
        const here = Object.keys(channel.presenceState()).some((key) => key !== userId);
        if (here && !partnerHereRef.current) {
          ping();
        }
        partnerHereRef.current = here;
        setPartnerHere(here);
      })
      .on("broadcast", { event: "hello" }, ({ payload }) => {
        const parsed = helloSchema.safeParse(payload);
        if (!parsed.success || parsed.data.from === userId) {
          return;
        }
        const snapshot = snapshotRef.current();
        if (snapshot) {
          send("state", { ...snapshot });
        }
      })
      .on("broadcast", { event: "ping" }, ({ payload }) => {
        const parsed = pingSchema.safeParse(payload);
        if (parsed.success && parsed.data.from !== userId) {
          send("pong", { to: parsed.data.from, sentAt: parsed.data.sentAt, partnerAt: Date.now() });
        }
      })
      .on("broadcast", { event: "pong" }, ({ payload }) => {
        const parsed = pongSchema.safeParse(payload);
        if (parsed.success && parsed.data.to === userId) {
          clockOffsetRef.current = clockOffsetFrom(parsed.data.sentAt, parsed.data.partnerAt, Date.now());
        }
      })
      .on("broadcast", { event: "state" }, ({ payload }) => {
        const parsed = statePayloadSchema.safeParse(payload);
        if (!parsed.success || parsed.data.from === userId) {
          return;
        }
        const { videoId, title, playing, position, at, by } = parsed.data;
        onStateRef.current({ videoId, title, playing, position, at, by });
      })
      .subscribe((nextStatus) => {
        if (nextStatus === "SUBSCRIBED") {
          setStatus("connected");
          void channel.track({ online_at: new Date().toISOString() });
          // Only the one who just arrived asks, so whoever was already listening keeps their song.
          send("hello", {});
          ping();
          return;
        }
        if (nextStatus === "CHANNEL_ERROR" || nextStatus === "TIMED_OUT") {
          setStatus("unavailable");
          setPartnerHere(false);
        }
      });

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      partnerHereRef.current = false;
      setStatus("connecting");
      setPartnerHere(false);
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, [coupleId, userId]);

  const broadcast = useCallback(
    (state: ListenState) => {
      void channelRef.current?.send({ type: "broadcast", event: "state", payload: { from: userId, ...state } });
    },
    [userId]
  );

  /** Asks the partner for what they're playing, e.g. after coming back to the app. */
  const requestSync = useCallback(() => {
    void channelRef.current?.send({ type: "broadcast", event: "hello", payload: { from: userId } });
  }, [userId]);

  /** How far the partner's clock runs ahead of this phone's, in ms. */
  const getClockOffset = useCallback(() => clockOffsetRef.current, []);

  return { status, partnerHere, broadcast, requestSync, getClockOffset };
}
