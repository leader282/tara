import type { PostgrestError } from "@supabase/supabase-js";

export type MusicErrorCode =
  | "bad_link"
  | "no_title"
  | "note_too_long"
  | "no_active_couple"
  | "network_error"
  | "unknown";

const musicErrorMessages: Record<MusicErrorCode, string> = {
  bad_link: "That doesn't look like a YouTube link. Copy it from YouTube's Share button and try again.",
  no_title: "Give the song a title.",
  note_too_long: "Keep the note to 140 characters.",
  no_active_couple: "Your couple space isn't active yet.",
  network_error: "Connection looks unstable right now. Please try again in a moment.",
  unknown: "We couldn't do that right now. Please try again.",
};

export class MusicActionError extends Error {
  code: MusicErrorCode;

  constructor(code: MusicErrorCode = "unknown") {
    super(musicErrorMessages[code]);
    this.name = "MusicActionError";
    this.code = code;
  }
}

function messageOf(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as PostgrestError).message ?? "");
  }
  return "";
}

const MESSAGE_CODES: [string[], MusicErrorCode][] = [
  [["youtube link could not be read"], "bad_link"],
  [["give the song a title"], "no_title"],
  [["140 characters"], "note_too_long"],
  [["active couple required", "expected exactly one active couple", "authentication required"], "no_active_couple"],
  [["network", "failed to fetch", "timeout"], "network_error"],
];

export function toMusicActionError(error: unknown): MusicActionError {
  if (error instanceof MusicActionError) {
    return error;
  }

  const normalized = messageOf(error).toLowerCase();
  const match = MESSAGE_CODES.find(([needles]) => needles.some((needle) => normalized.includes(needle)));
  return new MusicActionError(match ? match[1] : "unknown");
}

export function toMusicActionMessage(error: unknown): string {
  return toMusicActionError(error).message;
}
