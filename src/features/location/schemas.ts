import { z } from "zod";

import { SHARE_DURATIONS } from "@/features/location/constants";

const coordinateSchema = z.union([z.number(), z.string()]).transform((value, context) => {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) {
    context.addIssue({ code: "custom", message: "Invalid place" });
    return z.NEVER;
  }

  return parsed;
});

const placeRowSchema = z.object({
  id: z.string().uuid(),
  latitude: coordinateSchema,
  longitude: coordinateSchema,
  place_label: z.string().nullable(),
  arrived_at: z.string().min(1),
});

export const locationShareRowSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  user_id: z.string().uuid(),
  started_at: z.string().min(1),
  ends_at: z.string().min(1).nullable(),
  location_places: z.array(placeRowSchema).nullish(),
});

export const locationShareRowsSchema = z.array(locationShareRowSchema);

export const startLocationShareRowSchema = z.object({
  share_id: z.string().uuid(),
  ends_at: z.string().min(1).nullable(),
});

export const shareDurationSchema = z.union([
  z.literal(SHARE_DURATIONS[0].minutes),
  z.literal(SHARE_DURATIONS[1].minutes),
  z.null(),
]);
