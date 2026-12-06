import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { joinDoodleLive, type DoodleLiveHandlers } from "@/features/games/api/doodleLiveHub";

// Mirrors the two behaviors of the real client that matter here: channel() returns the existing
// channel for a name, and adding a listener after subscribe() throws.
class MockChannel {
  topic: string;
  subscribed = false;
  tracked: unknown[] = [];
  untracks = 0;
  sent: unknown[] = [];
  private statusCallback: ((status: string) => void) | null = null;
  private broadcastHandlers = new Map<string, (message: { payload: unknown }) => void>();
  private presenceHandler: (() => void) | null = null;
  presence: Record<string, unknown[]> = {};

  constructor(topic: string) {
    this.topic = topic;
  }

  on(type: string, filter: { event: string }, callback: (message: { payload: unknown }) => void) {
    if (this.subscribed) {
      throw new Error(`cannot add \`${type}\` callbacks for ${this.topic} after \`subscribe()\`.`);
    }
    if (type === "presence") {
      this.presenceHandler = callback as () => void;
    } else {
      this.broadcastHandlers.set(filter.event, callback);
    }
    return this;
  }

  subscribe(callback: (status: string) => void) {
    this.subscribed = true;
    this.statusCallback = callback;
    return this;
  }

  presenceState() {
    return this.presence;
  }

  track(payload: unknown) {
    this.tracked.push(payload);
    return Promise.resolve("ok");
  }

  untrack() {
    this.untracks += 1;
    return Promise.resolve("ok");
  }

  send(message: unknown) {
    this.sent.push(message);
    return Promise.resolve("ok");
  }

  // Test helpers
  connect() {
    this.statusCallback?.("SUBSCRIBED");
  }

  receive(event: string, payload: unknown) {
    this.broadcastHandlers.get(event)?.({ payload });
  }

  syncPresence(state: Record<string, unknown[]>) {
    this.presence = state;
    this.presenceHandler?.();
  }
}

const channels: MockChannel[] = [];

jest.mock("@/lib/supabase/client", () => ({
  supabase: {
    getChannels: () => channels,
    channel: (name: string) => {
      const topic = `realtime:${name}`;
      const existing = channels.find((channel) => channel.topic === topic);
      if (existing) {
        return existing;
      }
      const created = new MockChannel(topic);
      channels.push(created);
      return created;
    },
    removeChannel: async (channel: MockChannel) => {
      const index = channels.indexOf(channel);
      if (index >= 0) {
        channels.splice(index, 1);
      }
      return "ok";
    },
  },
}));

const COUPLE = "10000000-0000-4000-8000-000000000001";
const ME = "me";

function handlers(): jest.Mocked<DoodleLiveHandlers> {
  return { onStatus: jest.fn(), onPresence: jest.fn(), onBroadcast: jest.fn() };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("doodle live hub", () => {
  beforeEach(() => {
    channels.length = 0;
  });

  it("lets the drawing screen join while the Play tab is already listening", async () => {
    const lobby = handlers();
    const drawer = handlers();

    const lobbyConnection = joinDoodleLive(COUPLE, ME, lobby);
    await flush();
    expect(channels).toHaveLength(1);
    channels[0].connect();

    // This used to throw "cannot add `presence` callbacks ... after `subscribe()`".
    const drawerConnection = joinDoodleLive(COUPLE, ME, drawer);
    drawerConnection.setPresence({ role: "drawer", pattern: "___" });
    await flush();

    expect(channels).toHaveLength(1);
    expect(drawer.onStatus).toHaveBeenCalledWith("connected");
    expect(channels[0].tracked).toEqual([{ role: "drawer", pattern: "___" }]);

    channels[0].receive("sent", { from: "partner", sessionId: "abc" });
    expect(lobby.onBroadcast).toHaveBeenCalledWith("sent", { from: "partner", sessionId: "abc" });
    expect(drawer.onBroadcast).toHaveBeenCalledWith("sent", { from: "partner", sessionId: "abc" });

    drawerConnection.close();
    lobbyConnection.close();
  });

  it("stops announcing the drawing when its screen closes but keeps the channel for the Play tab", async () => {
    const lobbyConnection = joinDoodleLive(COUPLE, ME, handlers());
    await flush();
    channels[0].connect();

    const drawerConnection = joinDoodleLive(COUPLE, ME, handlers());
    drawerConnection.setPresence({ role: "drawer", pattern: "__" });
    drawerConnection.close();
    await flush();

    expect(channels[0].untracks).toBe(1);
    expect(channels).toHaveLength(1);

    lobbyConnection.close();
    await flush();
    expect(channels).toHaveLength(0);
  });

  it("opens a fresh channel after the last user leaves", async () => {
    const first = joinDoodleLive(COUPLE, ME, handlers());
    await flush();
    channels[0].connect();
    first.close();
    await flush();
    expect(channels).toHaveLength(0);

    const second = joinDoodleLive(COUPLE, ME, handlers());
    await flush();
    expect(channels).toHaveLength(1);
    expect(channels[0].subscribed).toBe(true);
    second.close();
    await flush();
  });

  it("tells a late joiner who is already on the channel and sends with its own id", async () => {
    const first = joinDoodleLive(COUPLE, ME, handlers());
    await flush();
    channels[0].connect();
    channels[0].syncPresence({ partner: [{ role: "drawer", pattern: "____" }] });

    const watcher = handlers();
    const watcherConnection = joinDoodleLive(COUPLE, ME, watcher);
    await flush();

    expect(watcher.onPresence).toHaveBeenCalledWith({ partner: [{ role: "drawer", pattern: "____" }] });

    watcherConnection.send("hello", {});
    expect(channels[0].sent).toEqual([{ type: "broadcast", event: "hello", payload: { from: ME } }]);

    watcherConnection.close();
    first.close();
    await flush();
  });
});
