import type { IconName } from "@/components/ui";
import { GAME_DETAILS } from "@/features/games/constants";
import { HEART_TO_HEART_LEVELS } from "@/features/games/content";
import { PRESENCE_PULSE_OPTIONS } from "@/features/presence/constants";
import { normalizeRitualCategory, RITUAL_CATEGORY_LABELS } from "@/features/rituals/constants";
import type { GameFinishedPayload, TimelineDisplayItem } from "@/features/timeline/types";
import { formatDateOnly, formatMeetupDateTime, formatTimelineDateTime } from "@/lib/dates/format";

export type TimelineDetailLine = {
  icon: IconName;
  label: string;
};

function getPulseLabel(pulseType: string | undefined): string {
  if (pulseType && pulseType in PRESENCE_PULSE_OPTIONS) {
    return PRESENCE_PULSE_OPTIONS[pulseType as keyof typeof PRESENCE_PULSE_OPTIONS].label;
  }

  return "A gentle pulse";
}

function getGameName(gameType: string | undefined): string | null {
  if (!gameType || !(gameType in GAME_DETAILS)) {
    return null;
  }

  const { name } = GAME_DETAILS[gameType as keyof typeof GAME_DETAILS];
  // The classics read better in lowercase mid-sentence.
  return ["tic_tac_toe", "dots_and_boxes", "connect_four", "memory_match"].includes(gameType) ? name.toLowerCase() : name;
}

// Pulses are the one moment that goes from one partner to the other, so say who sent it.
export function getTimelineTitle(item: TimelineDisplayItem, actorName: string | null): string {
  if (item.payload.type === "game_finished") {
    const gameName = getGameName(item.payload.value.game_type);
    return gameName ? `Played ${gameName}` : item.title;
  }

  return item.type === "presence_sent" && actorName ? `${actorName} sent a pulse` : item.title;
}

/** "You" or the partner's name for a user in the couple. */
export type TimelinePersonName = (userId: string | null) => string | null;

function getGameLines(payload: GameFinishedPayload, getPersonName: TimelinePersonName): TimelineDetailLine[] {
  switch (payload.game_type) {
    case "this_or_that":
      return payload.matches !== undefined && payload.total !== undefined
        ? [{ icon: "git-compare-outline", label: `Matched on ${payload.matches} of ${payload.total}.` }]
        : [];
    case "guess_my_answer":
      return payload.correct_total !== undefined && payload.total !== undefined
        ? [{ icon: "bulb-outline", label: `Guessed ${payload.correct_total} of ${payload.total} between you.` }]
        : [];
    case "doodle_guess": {
      const lines: TimelineDetailLine[] = [];
      const drawer = getPersonName(payload.drawer_id ?? null);
      if (drawer) {
        lines.push({ icon: "brush-outline", label: `Drawn by ${drawer}.` });
      }
      if (payload.word) {
        lines.push({
          icon: payload.guessed ? "checkmark-circle-outline" : "eye-outline",
          label: payload.guessed ? `Guessed "${payload.word}".` : `The word was "${payload.word}".`,
        });
      }
      return lines;
    }
    case "petals": {
      const lines: TimelineDetailLine[] = [];
      const author = getPersonName(payload.author_id ?? null);
      if (author) {
        lines.push({ icon: "flower-outline", label: `Word picked by ${author}.` });
      }
      if (payload.word) {
        lines.push({
          icon: payload.guessed ? "checkmark-circle-outline" : "eye-outline",
          label: payload.guessed ? `Guessed "${payload.word}".` : `The word was "${payload.word}".`,
        });
      }
      return lines;
    }
    case "two_truths": {
      const author = getPersonName(payload.author_id ?? null);
      const lines: TimelineDetailLine[] = author ? [{ icon: "create-outline", label: `Written by ${author}.` }] : [];
      if (payload.guessed !== undefined) {
        lines.push({
          icon: payload.guessed ? "search-outline" : "sparkles-outline",
          label: payload.guessed ? "The lie was spotted." : "The lie slipped past.",
        });
      }
      return lines;
    }
    case "heart_to_heart": {
      const level = HEART_TO_HEART_LEVELS.find((option) => option.level === payload.level);
      const lines: TimelineDetailLine[] = [];
      if (level) {
        lines.push({ icon: "heart-half-outline", label: `${level.title} questions.` });
      }
      if (payload.total !== undefined) {
        lines.push({ icon: "chatbubbles-outline", label: `Answered ${payload.total} questions together.` });
      }
      return lines;
    }
    case "finish_sentence":
      return payload.total !== undefined
        ? [{ icon: "create-outline", label: `Finished ${payload.total} sentences for each other.` }]
        : [];
    case "tic_tac_toe":
    case "dots_and_boxes":
    case "connect_four":
    case "memory_match": {
      const winner = payload.winner_user_id ? getPersonName(payload.winner_user_id) : null;
      const lines: TimelineDetailLine[] = [
        {
          icon: "trophy-outline",
          label: payload.winner_user_id ? `${winner ?? "Someone"} won.` : "It ended in a draw.",
        },
      ];
      if (payload.scores && payload.players) {
        const [first, second] = payload.players;
        lines.push({
          icon: "grid-outline",
          label: `${getPersonName(first) ?? "One of you"} ${payload.scores[0]} · ${getPersonName(second) ?? "the other"} ${payload.scores[1]}`,
        });
      }
      return lines;
    }
    default:
      return [];
  }
}

// The card's own time already says when it happened, so these lines never repeat it.
export function getTimelineDetailLines(
  item: TimelineDisplayItem,
  getPersonName: TimelinePersonName = () => null
): TimelineDetailLine[] {
  const { payload } = item;

  switch (payload.type) {
    case "presence_sent": {
      const lines: TimelineDetailLine[] = [
        { icon: "heart-outline", label: getPulseLabel(payload.value.pulse_type) },
      ];
      if (payload.value.has_optional_message && !item.message) {
        lines.push({ icon: "chatbubble-outline", label: "Included a short note." });
      }
      return lines;
    }
    case "ritual_completed": {
      const { category, scheduled_for: scheduledFor } = payload.value;
      const lines: TimelineDetailLine[] = [];
      if (category) {
        lines.push({ icon: "sparkles-outline", label: RITUAL_CATEGORY_LABELS[normalizeRitualCategory(category)] });
      }
      // Only mention the ritual's day if it was answered on a later one.
      const scheduledLabel =
        scheduledFor && scheduledFor !== item.createdAt.slice(0, 10) ? formatDateOnly(scheduledFor) : null;
      if (scheduledLabel) {
        lines.push({ icon: "calendar-outline", label: `For ${scheduledLabel}` });
      }
      return lines;
    }
    case "capsule_created": {
      const unlockLabel = formatTimelineDateTime(payload.value.unlock_at);
      const lines: TimelineDetailLine[] = [
        { icon: "lock-closed-outline", label: unlockLabel ? `Unlocks ${unlockLabel}.` : "Saved to open later." },
      ];
      if (payload.value.has_note) {
        lines.push({ icon: "document-text-outline", label: "Includes a private note." });
      }
      if (payload.value.has_media) {
        lines.push({ icon: "image-outline", label: "Includes photos or videos." });
      }
      return lines;
    }
    case "capsule_opened": {
      const unlockLabel = formatTimelineDateTime(payload.value.unlock_at);
      return unlockLabel ? [{ icon: "time-outline", label: `Was set to open ${unlockLabel}.` }] : [];
    }
    case "countdown_updated": {
      const meetupLabel = formatMeetupDateTime(payload.value.next_meetup_at ?? null);
      const lines: TimelineDetailLine[] = [
        { icon: "calendar-outline", label: meetupLabel ? `Next meetup: ${meetupLabel}.` : "The meetup was cleared." },
      ];
      if (payload.value.has_location || payload.value.next_meetup_location?.trim()) {
        lines.push({ icon: "location-outline", label: "Includes a place." });
      }
      return lines;
    }
    case "game_finished":
      return getGameLines(payload.value, getPersonName);
    case "tap_together": {
      const seconds = payload.value.held_seconds;
      return seconds
        ? [{ icon: "hand-left-outline", label: `Held the screen for ${seconds} ${seconds === 1 ? "second" : "seconds"}, at the same time.` }]
        : [];
    }
    default:
      return [{ icon: "shield-checkmark-outline", label: "This shared moment is saved safely." }];
  }
}

// Read-only cards are read out as one item, so the label carries everything they show.
export function getTimelineAccessibilityLabel(
  item: TimelineDisplayItem,
  title: string,
  lines: TimelineDetailLine[]
): string {
  return [`${item.typeLabel}: ${title}`, ...lines.map((line) => line.label), item.message, item.createdAtLabel]
    .filter((part): part is string => Boolean(part))
    .map((part) => part.replace(/\.$/, ""))
    .join(". ");
}
