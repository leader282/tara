import { useCallback, useEffect, useRef, useState } from "react";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { z } from "zod";

import { doodleStrokeSchema } from "@/features/games/schemas";
import type { DoodleStroke } from "@/features/games/types";
import { supabase } from "@/lib/supabase/client";

/**
 * - `drawer` is drawing right now and broadcasts every stroke.
 * - `watcher` has the watch screen open and mirrors the strokes.
 * - `lobby` only listens for whether the partner is drawing (the Play tab), and isn't seen.
 */
export type DoodleLiveRole = "drawer" | "watcher" | "lobby";

export type DoodleLiveStatus = "connecting" | "connected" | "unavailable";

// Big drawings are sent in pieces so no single broadcast gets too large.
const SNAPSHOT_CHUNK = 40;

const presenceSchema = z.object({ role: z.enum(["drawer", "watcher"]), pattern: z.string().max(40).optional() });
const strokePayloadSchema = z.object({ from: z.string(), stroke: doodleStrokeSchema });
const snapshotPayloadSchema = z.object({
  from: z.string(),
  strokes: z.array(doodleStrokeSchema),
  part: z.number().int().min(0),
  parts: z.number().int().min(1),
});
const fromPayloadSchema = z.object({ from: z.string() });
const sentPayloadSchema = z.object({ from: z.string(), sessionId: z.string().uuid() });

type LiveState = {
  status: DoodleLiveStatus;
  /** The partner has the drawing screen open, with this word pattern ("___ ____"). */
  partnerDrawing: { pattern: string | null } | null;
  partnerWatching: boolean;
  strokes: DoodleStroke[];
  /** Set once the drawer sends the finished doodle. */
  sentSessionId: string | null;
};

const INITIAL_STATE: LiveState = {
  status: "connecting",
  partnerDrawing: null,
  partnerWatching: false,
  strokes: [],
  sentSessionId: null,
};

type Options = {
  /** The drawer's current strokes, for catching up a watcher who just arrived. */
  getStrokes?: () => readonly DoodleStroke[];
  /** The drawer's word with letters hidden. */
  pattern?: string | null;
};

/** One private Realtime channel per couple, doodle-live:<couple id>. Strokes are never stored. */
export function useDoodleLiveChannel(
  coupleId: string | null | undefined,
  userId: string | null | undefined,
  role: DoodleLiveRole,
  { getStrokes, pattern = null }: Options = {}
) {
  const [state, setState] = useState<LiveState>(INITIAL_STATE);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const getStrokesRef = useRef(getStrokes);
  const snapshotPartsRef = useRef<DoodleStroke[][]>([]);

  useEffect(() => {
    getStrokesRef.current = getStrokes;
  }, [getStrokes]);

  const sendSnapshot = useCallback(
    (channel: RealtimeChannel) => {
      const strokes = getStrokesRef.current?.() ?? [];
      const parts = Math.max(1, Math.ceil(strokes.length / SNAPSHOT_CHUNK));
      for (let part = 0; part < parts; part += 1) {
        void channel.send({
          type: "broadcast",
          event: "snapshot",
          payload: { from: userId, part, parts, strokes: strokes.slice(part * SNAPSHOT_CHUNK, (part + 1) * SNAPSHOT_CHUNK) },
        });
      }
    },
    [userId]
  );

  useEffect(() => {
    if (!coupleId || !userId) {
      return;
    }

    const channel = supabase.channel(`doodle-live:${coupleId}`, {
      config: { private: true, broadcast: { self: false }, presence: { key: userId } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const partnerEntries = Object.entries(channel.presenceState())
          .filter(([key]) => key !== userId)
          .flatMap(([, metas]) => metas)
          .map((meta) => presenceSchema.safeParse(meta))
          .flatMap((parsed) => (parsed.success ? [parsed.data] : []));
        const drawing = partnerEntries.find((entry) => entry.role === "drawer");
        const watching = partnerEntries.some((entry) => entry.role === "watcher");
        setState((current) => ({
          ...current,
          partnerDrawing: drawing ? { pattern: drawing.pattern ?? null } : null,
          partnerWatching: watching,
        }));
      })
      .on("broadcast", { event: "hello" }, ({ payload }) => {
        const parsed = fromPayloadSchema.safeParse(payload);
        if (role === "drawer" && parsed.success && parsed.data.from !== userId) {
          sendSnapshot(channel);
        }
      })
      .on("broadcast", { event: "stroke" }, ({ payload }) => {
        const parsed = strokePayloadSchema.safeParse(payload);
        if (role !== "watcher" || !parsed.success || parsed.data.from === userId) {
          return;
        }
        setState((current) => ({ ...current, strokes: [...current.strokes, parsed.data.stroke] }));
      })
      .on("broadcast", { event: "undo" }, ({ payload }) => {
        const parsed = fromPayloadSchema.safeParse(payload);
        if (role !== "watcher" || !parsed.success || parsed.data.from === userId) {
          return;
        }
        setState((current) => ({ ...current, strokes: current.strokes.slice(0, -1) }));
      })
      .on("broadcast", { event: "clear" }, ({ payload }) => {
        const parsed = fromPayloadSchema.safeParse(payload);
        if (role !== "watcher" || !parsed.success || parsed.data.from === userId) {
          return;
        }
        setState((current) => ({ ...current, strokes: [] }));
      })
      .on("broadcast", { event: "snapshot" }, ({ payload }) => {
        const parsed = snapshotPayloadSchema.safeParse(payload);
        if (role !== "watcher" || !parsed.success || parsed.data.from === userId) {
          return;
        }
        const { part, parts, strokes } = parsed.data;
        if (part === 0) {
          snapshotPartsRef.current = [];
        }
        snapshotPartsRef.current[part] = strokes;
        if (part === parts - 1) {
          const all = snapshotPartsRef.current.flat();
          setState((current) => ({ ...current, strokes: all }));
        }
      })
      .on("broadcast", { event: "sent" }, ({ payload }) => {
        const parsed = sentPayloadSchema.safeParse(payload);
        if (!parsed.success || parsed.data.from === userId) {
          return;
        }
        setState((current) => ({ ...current, sentSessionId: parsed.data.sessionId }));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setState((current) => ({ ...current, status: "connected" }));
          if (role === "drawer" || role === "watcher") {
            void channel.track(role === "drawer" ? { role, pattern: pattern ?? undefined } : { role });
          }
          if (role === "watcher") {
            void channel.send({ type: "broadcast", event: "hello", payload: { from: userId } });
          }
          return;
        }

        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setState((current) => ({ ...current, status: "unavailable", partnerDrawing: null, partnerWatching: false }));
        }
      });

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
    // The pattern is only announced on joining; changing words remounts the drawing step.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coupleId, userId, role, sendSnapshot]);

  const broadcast = useCallback(
    (event: "stroke" | "undo" | "clear" | "sent", extra: Record<string, unknown> = {}) => {
      const channel = channelRef.current;
      if (!channel || !userId) {
        return;
      }
      void channel.send({ type: "broadcast", event, payload: { from: userId, ...extra } });
    },
    [userId]
  );

  const sendStroke = useCallback((stroke: DoodleStroke) => broadcast("stroke", { stroke }), [broadcast]);
  const sendUndo = useCallback(() => broadcast("undo"), [broadcast]);
  const sendClear = useCallback(() => broadcast("clear"), [broadcast]);
  const sendSent = useCallback((sessionId: string) => broadcast("sent", { sessionId }), [broadcast]);

  return { ...state, sendStroke, sendUndo, sendClear, sendSent };
}
