export const NOTIFICATION_TYPES = [
  "presence_pulse",
  "ritual_ready",
  "ritual_reminder",
  "capsule_unlocked",
  "countdown_reminder",
  "system_test",
  "game_invite",
  "game_turn",
  "game_result",
  "location_share",
  "location_note",
  "music",
] as const;

export const NOTIFICATION_PERMISSION_STATES = [
  "undetermined",
  "denied",
  "granted",
  "provisional",
] as const;

export const NOTIFICATION_TYPE_EMOJI: Record<(typeof NOTIFICATION_TYPES)[number], string> = {
  presence_pulse: "💌",
  ritual_ready: "✨",
  ritual_reminder: "📝",
  capsule_unlocked: "🎁",
  countdown_reminder: "✈️",
  system_test: "🔔",
  game_invite: "🎲",
  game_turn: "🎲",
  game_result: "✨",
  location_share: "🌙",
  location_note: "📍",
  music: "🎵",
};

export const PARTNER_NOTIFICATION_TYPES: readonly string[] = [
  "presence_pulse",
  "ritual_ready",
  "capsule_unlocked",
  "game_invite",
  "game_turn",
  "game_result",
  "location_share",
  "location_note",
  "music",
];

export const NOTIFICATION_ANDROID_CHANNEL_ID = "tara-gentle-updates";
export const NOTIFICATION_ANDROID_CHANNEL_NAME = "Gentle updates";

export const NOTIFICATION_FALLBACK_ROUTE = "/(couple)";
