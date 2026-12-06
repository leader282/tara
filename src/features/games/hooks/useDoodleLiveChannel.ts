import { useCallback, useEffect, useRef, useState } from "react";

import { z } from "zod";

import { joinDoodleLive, type DoodleLiveConnection, type DoodleLiveStatus } from "@/features/games/api/doodleLiveHub";
import { doodleStrokeSchema } from "@/features/games/schemas";
import type { DoodleStroke } from "@/features/games/types";

/**
 * - `drawer` is drawing right now and broadcasts every stroke.
 * - `watcher` has the watch screen open and mirrors the strokes.
 * - `lobby` only listens for whether the partner is drawing (the Play tab), and isn't seen.
 */
export type DoodleLiveRole = "drawer" | "watcher" | "lobby";

export type { DoodleLiveStatus };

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

/**
 * Joins the couple's private Realtime channel, doodle-live:<couple id>. The channel itself is shared
 * (see doodleLiveHub), so the Play tab, the drawing screen, and the watching screen can all be open
 * at once. Strokes are never stored.
 */
export function useDoodleLiveChannel(
  coupleId: string | null | undefined,
  userId: string | null | undefined,
  role: DoodleLiveRole,
  { getStrokes, pattern = null }: Options = {}
) {
  const [state, setState] = useState<LiveState>(INITIAL_STATE);
  const connectionRef = useRef<DoodleLiveConnection | null>(null);
  const getStrokesRef = useRef(getStrokes);
  const patternRef = useRef(pattern);
  const snapshotPartsRef = useRef<DoodleStroke[][]>([]);

  useEffect(() => {
    getStrokesRef.current = getStrokes;
    patternRef.current = pattern;
  }, [getStrokes, pattern]);

  useEffect(() => {
    if (!coupleId || !userId) {
      return;
    }

    const sendSnapshot = () => {
      const strokes = getStrokesRef.current?.() ?? [];
      const parts = Math.max(1, Math.ceil(strokes.length / SNAPSHOT_CHUNK));
      for (let part = 0; part < parts; part += 1) {
        connectionRef.current?.send("snapshot", {
          part,
          parts,
          strokes: strokes.slice(part * SNAPSHOT_CHUNK, (part + 1) * SNAPSHOT_CHUNK),
        });
      }
    };

    const connection = joinDoodleLive(coupleId, userId, {
      onStatus: (status) => {
        setState((current) =>
          status === "unavailable"
            ? { ...current, status, partnerDrawing: null, partnerWatching: false }
            : { ...current, status }
        );
        if (status === "connected" && role === "watcher") {
          connectionRef.current?.send("hello", {});
        }
      },
      onPresence: (presenceState) => {
        const partnerEntries = Object.entries(presenceState)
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
      },
      onBroadcast: (event, payload) => {
        if (event === "hello") {
          const parsed = fromPayloadSchema.safeParse(payload);
          if (role === "drawer" && parsed.success && parsed.data.from !== userId) {
            sendSnapshot();
          }
          return;
        }

        if (event === "sent") {
          const parsed = sentPayloadSchema.safeParse(payload);
          if (parsed.success && parsed.data.from !== userId) {
            const sessionId = parsed.data.sessionId;
            setState((current) => ({ ...current, sentSessionId: sessionId }));
          }
          return;
        }

        if (role !== "watcher") {
          return;
        }

        if (event === "stroke") {
          const parsed = strokePayloadSchema.safeParse(payload);
          if (parsed.success && parsed.data.from !== userId) {
            const stroke = parsed.data.stroke;
            setState((current) => ({ ...current, strokes: [...current.strokes, stroke] }));
          }
        } else if (event === "undo" || event === "clear") {
          const parsed = fromPayloadSchema.safeParse(payload);
          if (parsed.success && parsed.data.from !== userId) {
            setState((current) => ({ ...current, strokes: event === "undo" ? current.strokes.slice(0, -1) : [] }));
          }
        } else if (event === "snapshot") {
          const parsed = snapshotPayloadSchema.safeParse(payload);
          if (!parsed.success || parsed.data.from === userId) {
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
        }
      },
    });

    connectionRef.current = connection;
    // The pattern is only announced on joining; changing words remounts the drawing step.
    connection.setPresence(
      role === "drawer" ? { role, pattern: patternRef.current } : role === "watcher" ? { role } : null
    );

    return () => {
      connectionRef.current = null;
      connection.close();
    };
  }, [coupleId, userId, role]);

  const broadcast = useCallback((event: "stroke" | "undo" | "clear" | "sent", extra: Record<string, unknown> = {}) => {
    connectionRef.current?.send(event, extra);
  }, []);

  const sendStroke = useCallback((stroke: DoodleStroke) => broadcast("stroke", { stroke }), [broadcast]);
  const sendUndo = useCallback(() => broadcast("undo"), [broadcast]);
  const sendClear = useCallback(() => broadcast("clear"), [broadcast]);
  const sendSent = useCallback((sessionId: string) => broadcast("sent", { sessionId }), [broadcast]);

  return { ...state, sendStroke, sendUndo, sendClear, sendSent };
}
