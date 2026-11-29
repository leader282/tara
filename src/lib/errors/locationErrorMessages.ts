import type { PostgrestError } from "@supabase/supabase-js";

export type LocationErrorCode =
  | "permission_denied"
  | "unavailable"
  | "no_active_couple"
  | "not_paired_yet"
  | "invalid_duration"
  | "not_found"
  | "not_owner"
  | "ended"
  | "invalid_place"
  | "invalid_note"
  | "network_error"
  | "unknown";

const locationErrorMessages: Record<LocationErrorCode, string> = {
  permission_denied: "Tara needs location access before it can share where you are. Nothing is shared until you allow it.",
  unavailable: "Location isn't available on this device.",
  no_active_couple: "Your couple space isn't active yet.",
  not_paired_yet: "This opens once your partner has joined.",
  invalid_duration: "Choose 1 hour, 2 hours, or until you stop.",
  not_found: "That's already gone.",
  not_owner: "That one isn't yours to change.",
  ended: "Sharing has ended.",
  invalid_place: "That place couldn't be saved.",
  invalid_note: "Write a short note, up to 120 characters.",
  network_error: "Connection looks unstable right now. Please try again in a moment.",
  unknown: "We couldn't do that right now. Please try again.",
};

export class LocationActionError extends Error {
  code: LocationErrorCode;

  constructor(code: LocationErrorCode = "unknown", message?: string) {
    super(message ?? locationErrorMessages[code]);
    this.name = "LocationActionError";
    this.code = code;
  }
}

function isPostgrestError(error: unknown): error is PostgrestError {
  if (!error || typeof error !== "object") {
    return false;
  }

  return "message" in error && "code" in error;
}

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

const MESSAGE_CODES: [string[], LocationErrorCode][] = [
  [["both of you need to be here"], "not_paired_yet"],
  [["active couple required", "expected exactly one active couple", "authentication required"], "no_active_couple"],
  [["choose 1 hour"], "invalid_duration"],
  [["could not be found"], "not_found"],
  [["only you can update", "only you can stop", "only you can delete"], "not_owner"],
  [["write a short note"], "invalid_note"],
  [["sharing has ended"], "ended"],
  [["could not be saved"], "invalid_place"],
];

export function toLocationActionError(error: unknown): LocationActionError {
  if (error instanceof LocationActionError) {
    return error;
  }

  const message = isPostgrestError(error)
    ? error.message
    : error instanceof Error
      ? error.message
      : "";
  const normalized = message.toLowerCase();

  if (includesAny(normalized, ["network", "failed to fetch", "timeout"])) {
    return new LocationActionError("network_error");
  }

  for (const [needles, code] of MESSAGE_CODES) {
    if (includesAny(normalized, needles)) {
      return new LocationActionError(code);
    }
  }

  return new LocationActionError("unknown");
}

export function toLocationActionMessage(error: unknown): string {
  return toLocationActionError(error).message;
}
