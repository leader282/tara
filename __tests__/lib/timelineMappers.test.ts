import { describe, expect, it } from "@jest/globals";

import { getTimelineDetailLines, getTimelineTitle } from "@/features/timeline/details";
import { parseTimelinePayload } from "@/features/timeline/mappers";
import type { TimelineDisplayItem } from "@/features/timeline/types";
import type { Json } from "@/lib/supabase/database.types";

const UUID = "11111111-1111-4111-8111-111111111111";
const PARTNER_ID = "22222222-2222-4222-8222-222222222222";

function displayItem(rawType: "game_finished" | "tap_together", payload: Json): TimelineDisplayItem {
  return {
    id: UUID,
    coupleId: UUID,
    actorId: UUID,
    title: "Played a game",
    createdAt: "2026-11-22T10:00:00.000Z",
    createdAtLabel: "Nov 22",
    type: rawType,
    rawType,
    typeLabel: "Game",
    iconText: "PLAY",
    payload: parseTimelinePayload(rawType, payload),
    message: null,
  };
}

const nameFor = (userId: string | null) => (userId === UUID ? "You" : userId === PARTNER_ID ? "Kavya" : null);

describe("timeline game moments", () => {
  it("names the game and who won, from this partner's side", () => {
    const item = displayItem("game_finished", {
      game_session_id: UUID,
      game_type: "dots_and_boxes",
      winner_user_id: PARTNER_ID,
      scores: [7, 9],
      players: [UUID, PARTNER_ID],
    });

    expect(getTimelineTitle(item, "You")).toBe("Played dots and boxes");
    expect(getTimelineDetailLines(item, nameFor).map((line) => line.label)).toEqual(["Kavya won.", "You 7 · Kavya 9"]);
  });

  it("describes the word, truth, and question games", () => {
    const petals = displayItem("game_finished", {
      game_type: "petals",
      guessed: true,
      word: "paris",
      author_id: PARTNER_ID,
    });
    expect(getTimelineTitle(petals, "You")).toBe("Played Petals");
    expect(getTimelineDetailLines(petals, nameFor).map((line) => line.label)).toEqual([
      "Word picked by Kavya.",
      'Guessed "paris".',
    ]);

    const truths = displayItem("game_finished", { game_type: "two_truths", guessed: false, author_id: UUID });
    expect(getTimelineDetailLines(truths, nameFor).map((line) => line.label)).toEqual([
      "Written by You.",
      "The lie slipped past.",
    ]);

    const heart = displayItem("game_finished", { game_type: "heart_to_heart", total: 3, level: "spicy" });
    expect(getTimelineDetailLines(heart).map((line) => line.label)).toEqual([
      "Spicy questions.",
      "Answered 3 questions together.",
    ]);

    const connect = displayItem("game_finished", { game_type: "connect_four", winner_user_id: UUID });
    expect(getTimelineTitle(connect, "You")).toBe("Played connect four");
  });

  it("shows how long you held on together", () => {
    const item = displayItem("tap_together", { held_seconds: 12 });

    expect(getTimelineDetailLines(item).map((line) => line.label)).toEqual([
      "Held the screen for 12 seconds, at the same time.",
    ]);
  });
});

describe("timeline payload mappers", () => {
  it("does not crash on unknown timeline types", () => {
    expect(() => parseTimelinePayload("new_type_from_future", { foo: "bar" })).not.toThrow();

    const payload = parseTimelinePayload("new_type_from_future", { foo: "bar" });
    expect(payload.type).toBe("unknown");
    expect(payload.value).toEqual({});
  });

  it("does not expose raw malformed JSON-like payloads", () => {
    const payload = parseTimelinePayload("presence_sent", "{\"note\":\"private\"}");

    expect(payload.type).toBe("presence_sent");
    expect(payload.value).toEqual({});
  });

  it("removes capsule note content from parsed payload", () => {
    const payload = parseTimelinePayload("capsule_created", {
      capsule_id: UUID,
      note: "this should never appear",
      has_note: true,
    });

    expect(payload.type).toBe("capsule_created");
    expect(payload.value).toEqual({
      capsule_id: UUID,
      has_note: true,
    });
  });

  it("removes ritual response text from parsed payload", () => {
    const payload = parseTimelinePayload("ritual_completed", {
      couple_ritual_id: UUID,
      response_text: "private response",
    });

    expect(payload.type).toBe("ritual_completed");
    expect(payload.value).toEqual({
      couple_ritual_id: UUID,
    });
  });
});
