import type { RealtimeChannel } from "@supabase/supabase-js";

import { supabase } from "@/lib/supabase/client";

/**
 * One private Realtime channel per couple, doodle-live:<couple id>.
 *
 * The Play tab listens on it while the drawing and watching screens are open on top of it, and
 * supabase.channel() hands back the channel that already exists for a name. Adding listeners to a
 * channel that has already joined throws, which is what used to crash the doodle game on start.
 * So the channel is opened once here, shared by everything that uses it, and closed when the last
 * user leaves.
 */

export type DoodleLiveStatus = "connecting" | "connected" | "unavailable";

/** What this phone says it's doing on the channel. The Play tab only listens, so it has no role. */
export type DoodleLivePresence = { role: "drawer"; pattern: string | null } | { role: "watcher" } | null;

export type DoodleLiveHandlers = {
  /** Called on joining, and whenever the connection changes. */
  onStatus: (status: DoodleLiveStatus) => void;
  /** Everyone's presence, keyed by user id. */
  onPresence: (presenceState: Record<string, unknown[]>) => void;
  onBroadcast: (event: string, payload: unknown) => void;
};

export type DoodleLiveConnection = {
  send: (event: string, payload: Record<string, unknown>) => void;
  setPresence: (presence: DoodleLivePresence) => void;
  close: () => void;
};

const BROADCAST_EVENTS = ["hello", "stroke", "undo", "clear", "snapshot", "sent"] as const;

type Member = { handlers: DoodleLiveHandlers; presence: DoodleLivePresence };

type Entry = {
  key: string;
  coupleId: string;
  userId: string;
  members: Set<Member>;
  channel: RealtimeChannel | null;
  status: DoodleLiveStatus;
  closed: boolean;
  tracked: string | null;
};

const entries = new Map<string, Entry>();
// A channel that is still shutting down has to finish before the same name is opened again.
const closing = new Map<string, Promise<unknown>>();

function topicOf(coupleId: string) {
  return `doodle-live:${coupleId}`;
}

/** Drawing wins over watching; both win over only listening. */
function strongestPresence(entry: Entry): DoodleLivePresence {
  let best: DoodleLivePresence = null;
  for (const member of entry.members) {
    if (member.presence?.role === "drawer") {
      return member.presence;
    }
    if (member.presence?.role === "watcher") {
      best = member.presence;
    }
  }
  return best;
}

function syncTracking(entry: Entry) {
  const channel = entry.channel;
  if (!channel || entry.closed || entry.status !== "connected") {
    return;
  }

  const presence = strongestPresence(entry);
  const signature = presence ? JSON.stringify(presence) : null;
  if (signature === entry.tracked) {
    return;
  }
  entry.tracked = signature;

  if (!presence) {
    void channel.untrack().catch(() => undefined);
    return;
  }
  const payload = presence.role === "drawer" ? { role: "drawer", pattern: presence.pattern ?? undefined } : { role: "watcher" };
  void channel.track(payload).catch(() => undefined);
}

function setStatus(entry: Entry, status: DoodleLiveStatus) {
  entry.status = status;
  // Presence is lost whenever the connection drops, so announce it again on the next join.
  entry.tracked = null;
  for (const member of [...entry.members]) {
    member.handlers.onStatus(status);
  }
  syncTracking(entry);
}

async function open(entry: Entry) {
  const topic = topicOf(entry.coupleId);

  await closing.get(entry.key);
  if (entry.closed) {
    return;
  }

  // A channel whose shutdown timed out would be handed back already joined.
  const stale = supabase.getChannels().find((existing) => existing.topic === `realtime:${topic}`);
  if (stale) {
    await supabase.removeChannel(stale).catch(() => undefined);
    if (entry.closed) {
      return;
    }
  }

  const channel = supabase.channel(topic, {
    config: { private: true, broadcast: { self: false }, presence: { key: entry.userId } },
  });
  entry.channel = channel;

  channel.on("presence", { event: "sync" }, () => {
    const state = channel.presenceState() as Record<string, unknown[]>;
    for (const member of [...entry.members]) {
      member.handlers.onPresence(state);
    }
  });

  for (const event of BROADCAST_EVENTS) {
    channel.on("broadcast", { event }, ({ payload }) => {
      for (const member of [...entry.members]) {
        member.handlers.onBroadcast(event, payload);
      }
    });
  }

  channel.subscribe((status) => {
    if (entry.closed) {
      return;
    }
    if (status === "SUBSCRIBED") {
      setStatus(entry, "connected");
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      setStatus(entry, "unavailable");
    }
  });
}

function shutDown(entry: Entry) {
  entry.closed = true;
  if (entries.get(entry.key) === entry) {
    entries.delete(entry.key);
  }

  const channel = entry.channel;
  entry.channel = null;
  if (!channel) {
    return;
  }

  const finished: Promise<void> = (async () => {
    await channel.untrack().catch(() => undefined);
    await supabase.removeChannel(channel).catch(() => undefined);
  })().finally(() => {
    if (closing.get(entry.key) === finished) {
      closing.delete(entry.key);
    }
  });
  closing.set(entry.key, finished);
}

/**
 * Joins the couple's doodle channel, opening it if this is the first user. The returned connection
 * must be closed when the screen goes away.
 */
export function joinDoodleLive(coupleId: string, userId: string, handlers: DoodleLiveHandlers): DoodleLiveConnection {
  const key = `${coupleId}:${userId}`;
  let entry = entries.get(key);
  if (!entry) {
    entry = { key, coupleId, userId, members: new Set(), channel: null, status: "connecting", closed: false, tracked: null };
    entries.set(key, entry);
    void open(entry).catch(() => {
      if (entry && !entry.closed) {
        setStatus(entry, "unavailable");
      }
    });
  }

  const joined = entry;
  const member: Member = { handlers, presence: null };
  joined.members.add(member);

  // Catch up on what the channel already knows, once the caller has the connection in hand.
  queueMicrotask(() => {
    if (joined.closed || !joined.members.has(member)) {
      return;
    }
    handlers.onStatus(joined.status);
    if (joined.channel && joined.status === "connected") {
      handlers.onPresence(joined.channel.presenceState() as Record<string, unknown[]>);
    }
  });

  return {
    send: (event, payload) => {
      if (joined.channel && joined.status === "connected" && !joined.closed) {
        void joined.channel.send({ type: "broadcast", event, payload: { from: userId, ...payload } }).catch(() => undefined);
      }
    },
    setPresence: (presence) => {
      member.presence = presence;
      syncTracking(joined);
    },
    close: () => {
      if (!joined.members.delete(member)) {
        return;
      }
      if (joined.members.size === 0) {
        shutDown(joined);
      } else {
        syncTracking(joined);
      }
    },
  };
}
