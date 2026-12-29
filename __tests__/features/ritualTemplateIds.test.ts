import { createHash } from "node:crypto";

import { describe, expect, it } from "@jest/globals";

import { coupleRitualWithTemplateRowSchema } from "@/features/rituals/schemas";
import { ritualCompletedPayloadSchema } from "@/features/timeline/schemas";

// The ritual library migration builds its ids as md5('tara-ritual:' || slug)::uuid.
function libraryId(slug: string): string {
  const hex = createHash("md5").update(`tara-ritual:${slug}`).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

describe("ritual library ids", () => {
  // "813c5f59-b7ad-99fb-c209-225670d80ef5" is a hosted library row: version 9, variant c.
  const ids = ["813c5f59-b7ad-99fb-c209-225670d80ef5", libraryId("any-slug"), libraryId("another-slug")];

  it.each(ids)("loads a ritual whose prompt id is %s", (templateId) => {
    const parsed = coupleRitualWithTemplateRowSchema.parse({
      id: "77777777-7777-4777-8777-777777777777",
      couple_id: "88888888-8888-4888-8888-888888888888",
      ritual_template_id: templateId,
      scheduled_for: "2026-12-29",
      status: "completed",
      created_at: "2026-12-29T09:00:00.000Z",
      updated_at: "2026-12-29T10:00:00.000Z",
      ritual_template: {
        id: templateId,
        title: "Next trip",
        description: null,
        category: "dreams",
        prompt: "Where should our next trip together be?",
        input_type: "text",
        is_active: true,
        created_at: "2026-12-05T19:14:07.242445+00:00",
      },
    });

    expect(parsed.ritual_template?.id).toBe(templateId);
    expect(ritualCompletedPayloadSchema.parse({ ritual_template_id: templateId }).ritual_template_id).toBe(templateId);
  });
});
