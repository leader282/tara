export const LOCATION_SHARE_TASK = "tara-location-share";

export const SHARE_STORAGE_KEY = "tara.location.share";

export const SHARE_DURATIONS = [
  { minutes: 60, label: "1 hour", description: "Ends by itself" },
  { minutes: 120, label: "2 hours", description: "A visit, or the evening" },
  { minutes: null, label: "Until I stop", description: "Stays on until you stop it" },
] as const;

export type ShareDurationMinutes = (typeof SHARE_DURATIONS)[number]["minutes"];

export const SHARE_UPDATE_DISTANCE_METERS = 25;

export const SHARE_UPDATE_INTERVAL_MS = 15_000;

export const NOTE_MAX_LENGTH = 120;

export const NOTE_SUGGESTIONS = ["On my way", "Reached", "Here now", "Leaving soon"] as const;
