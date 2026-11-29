import {
  locationNoteRowsSchema,
  locationShareRowsSchema,
  noteBodySchema,
  shareDurationSchema,
  startLocationShareRowSchema,
} from "@/features/location/schemas";
import type {
  LocationNote,
  LocationPlace,
  LocationShare,
  ShareDurationMinutes,
  StartLocationShareResult,
} from "@/features/location/types";
import { isShareLive } from "@/features/location/logic";
import { LocationActionError, toLocationActionError } from "@/lib/errors/locationErrorMessages";
import { supabase } from "@/lib/supabase/client";

const SHARE_SELECT =
  "id, couple_id, user_id, started_at, ends_at, location_places(id, latitude, longitude, place_label, arrived_at)";

function toPlace(row: {
  id: string;
  latitude: number;
  longitude: number;
  place_label: string | null;
  arrived_at: string;
}): LocationPlace {
  return {
    id: row.id,
    latitude: row.latitude,
    longitude: row.longitude,
    placeLabel: row.place_label,
    arrivedAt: row.arrived_at,
  };
}

function toShare(row: {
  id: string;
  couple_id: string;
  user_id: string;
  started_at: string;
  ends_at: string | null;
  location_places?: { id: string; latitude: number; longitude: number; place_label: string | null; arrived_at: string }[] | null;
}): LocationShare {
  const places = (row.location_places ?? []).map(toPlace).sort((left, right) => {
    return Date.parse(right.arrivedAt) - Date.parse(left.arrivedAt);
  });

  return {
    id: row.id,
    coupleId: row.couple_id,
    userId: row.user_id,
    startedAt: row.started_at,
    endsAt: row.ends_at,
    places,
  };
}

export async function listLocationShares(coupleId: string): Promise<LocationShare[]> {
  try {
    const { data, error } = await supabase
      .from("location_shares")
      .select(SHARE_SELECT)
      .eq("couple_id", coupleId);

    if (error) {
      throw toLocationActionError(error);
    }

    const rows = locationShareRowsSchema.parse(data ?? []);
    return rows.map(toShare).filter((share) => isShareLive(share));
  } catch (error) {
    throw toLocationActionError(error);
  }
}

export async function startLocationShare(minutes: ShareDurationMinutes): Promise<StartLocationShareResult> {
  try {
    const duration = shareDurationSchema.parse(minutes);
    // Postgres accepts null here for "until I stop". Generated types type the integer argument as number.
    const { data, error } = await supabase.rpc("start_location_share", {
      p_duration_minutes: duration === null ? (null as unknown as number) : duration,
    });

    if (error) {
      throw toLocationActionError(error);
    }

    const row = startLocationShareRowSchema.parse(data?.[0]);
    return { shareId: row.share_id, endsAt: row.ends_at };
  } catch (error) {
    throw toLocationActionError(error);
  }
}

export async function stopLocationShare(shareId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc("stop_location_share", {
      p_share_id: shareId,
    });

    if (error) {
      throw toLocationActionError(error);
    }
  } catch (error) {
    throw toLocationActionError(error);
  }
}

export async function recordLocationPlace(input: {
  shareId: string;
  latitude: number;
  longitude: number;
  placeLabel: string | null;
}): Promise<void> {
  try {
    const { error } = await supabase.rpc("record_location_place", {
      p_share_id: input.shareId,
      p_latitude: input.latitude,
      p_longitude: input.longitude,
      p_place_label: input.placeLabel ?? undefined,
    });

    if (error) {
      throw toLocationActionError(error);
    }
  } catch (error) {
    throw toLocationActionError(error);
  }
}

export async function purgeExpiredLocationShares(): Promise<void> {
  try {
    const { error } = await supabase.rpc("purge_expired_location_shares");
    if (error) {
      throw new LocationActionError("unknown");
    }
  } catch (error) {
    throw toLocationActionError(error);
  }
}

export async function listLocationNotes(coupleId: string): Promise<LocationNote[]> {
  try {
    const { data, error } = await supabase
      .from("location_notes")
      .select("id, user_id, body, latitude, longitude, place_label, created_at")
      .eq("couple_id", coupleId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      throw toLocationActionError(error);
    }

    return locationNoteRowsSchema.parse(data ?? []).map((row) => ({
      id: row.id,
      userId: row.user_id,
      body: row.body,
      latitude: row.latitude,
      longitude: row.longitude,
      placeLabel: row.place_label,
      createdAt: row.created_at,
    }));
  } catch (error) {
    throw toLocationActionError(error);
  }
}

export async function dropLocationNote(input: {
  body: string;
  latitude: number;
  longitude: number;
  placeLabel: string | null;
}): Promise<string> {
  try {
    const parsed = noteBodySchema.safeParse(input.body);
    if (!parsed.success) {
      throw new LocationActionError("invalid_note");
    }

    const { data, error } = await supabase.rpc("drop_location_note", {
      p_body: parsed.data,
      p_latitude: input.latitude,
      p_longitude: input.longitude,
      p_place_label: input.placeLabel ?? undefined,
    });

    if (error) {
      throw toLocationActionError(error);
    }

    return data;
  } catch (error) {
    throw toLocationActionError(error);
  }
}

export async function deleteLocationNote(noteId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc("delete_location_note", { p_note_id: noteId });

    if (error) {
      throw toLocationActionError(error);
    }
  } catch (error) {
    throw toLocationActionError(error);
  }
}
