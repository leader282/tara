import { useCallback, useEffect, useRef, useState } from "react";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { z } from "zod";

import { TAP_TOGETHER_MOVE_THROTTLE_MS } from "@/features/games/constants";
import { supabase } from "@/lib/supabase/client";

export type TapTouch = {
  down: boolean;
  /** 0 to 1 across the pad. */
  x: number;
  /** 0 to 1 down the pad. */
  y: number;
};

export type TapChannelStatus = "connecting" | "connected" | "unavailable";

const touchPayloadSchema = z.object({
  from: z.string(),
  down: z.boolean(),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});

type ChannelState = {
  status: TapChannelStatus;
  partnerHere: boolean;
  partnerTouch: TapTouch | null;
};

const INITIAL_STATE: ChannelState = { status: "connecting", partnerHere: false, partnerTouch: null };

/**
 * Both partners join tap-together:<couple id>, a private Realtime channel only the couple can use.
 * Presence says who has the screen open; broadcasts carry touches and are never stored.
 */
export function useTapTogetherChannel(coupleId: string | null | undefined, userId: string | null | undefined) {
  const [state, setState] = useState<ChannelState>(INITIAL_STATE);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastMoveSentAtRef = useRef(0);

  useEffect(() => {
    if (!coupleId || !userId) {
      return;
    }

    const channel = supabase.channel(`tap-together:${coupleId}`, {
      config: { private: true, broadcast: { self: false }, presence: { key: userId } },
    });

    channel
      .on("presence", { event: "sync" }, () => {
        const partnerHere = Object.keys(channel.presenceState()).some((key) => key !== userId);
        setState((current) => ({
          ...current,
          partnerHere,
          partnerTouch: partnerHere ? current.partnerTouch : null,
        }));
      })
      .on("broadcast", { event: "touch" }, ({ payload }) => {
        const parsed = touchPayloadSchema.safeParse(payload);
        if (!parsed.success || parsed.data.from === userId) {
          return;
        }
        const { down, x, y } = parsed.data;
        setState((current) => ({ ...current, partnerTouch: { down, x, y } }));
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setState((current) => ({ ...current, status: "connected" }));
          void channel.track({ online_at: new Date().toISOString() });
          return;
        }

        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setState((current) => ({ ...current, status: "unavailable", partnerHere: false, partnerTouch: null }));
        }
      });

    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      void channel.untrack();
      void supabase.removeChannel(channel);
    };
  }, [coupleId, userId]);

  /** Presses and releases always go out; moves are thinned out to spare the connection. */
  const sendTouch = useCallback(
    (touch: TapTouch, kind: "press" | "move") => {
      const channel = channelRef.current;
      if (!channel || !userId) {
        return;
      }

      const now = Date.now();
      if (kind === "move" && now - lastMoveSentAtRef.current < TAP_TOGETHER_MOVE_THROTTLE_MS) {
        return;
      }
      lastMoveSentAtRef.current = now;

      void channel.send({ type: "broadcast", event: "touch", payload: { from: userId, ...touch } });
    },
    [userId]
  );

  return { ...state, sendTouch };
}
