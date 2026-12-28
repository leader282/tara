import type { ListenState, SongPick } from "@/features/music/types";

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** Reads a video id from anything YouTube's Share button or address bar gives you. */
export function parseYouTubeId(input: string): string | null {
  const text = input.trim();
  if (VIDEO_ID.test(text)) {
    return text;
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let candidate: string | null = null;
  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const [, first, second] = url.pathname.split("/");
    if (first === "watch") {
      candidate = url.searchParams.get("v");
    } else if (first === "shorts" || first === "embed" || first === "live" || first === "v") {
      candidate = second ?? null;
    }
  }

  return candidate && VIDEO_ID.test(candidate) ? candidate : null;
}

export function youtubeThumbnail(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export function youtubeWatchUrl(videoId: string, seconds = 0): string {
  const start = Math.floor(seconds);
  return `https://www.youtube.com/watch?v=${videoId}${start > 0 ? `&t=${start}s` : ""}`;
}

/** The date the picker would call "today", as YYYY-MM-DD, in a timezone. */
export function todayIn(timeZone: string | null | undefined, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || undefined,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function todaysPick(picks: SongPick[], userId: string | null | undefined, today: string) {
  return picks.find((pick) => pick.userId === userId && pick.pickedOn === today) ?? null;
}

export function pickDayLabel(pickedOn: string, today: string): string {
  if (pickedOn === today) {
    return "Today";
  }
  const day = Date.parse(`${pickedOn}T12:00:00Z`);
  const todayMs = Date.parse(`${today}T12:00:00Z`);
  const days = Math.round((todayMs - day) / 86_400_000);
  if (days === 1) {
    return "Yesterday";
  }
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(day)
  );
}

/**
 * Where playback should be right now on this phone. `clockOffsetMs` is how far the partner's clock
 * runs ahead of this one.
 */
export function expectedPosition(state: ListenState, nowMs: number, clockOffsetMs = 0): number {
  if (!state.playing) {
    return state.position;
  }
  const elapsed = (nowMs - (state.at - clockOffsetMs)) / 1000;
  return Math.max(0, state.position + Math.max(0, elapsed));
}

/** Small drift is left alone, since every seek makes an audible hiccup. */
export const DRIFT_TOLERANCE_SECONDS = 0.75;

export function needsResync(actual: number, expected: number): boolean {
  return Math.abs(actual - expected) > DRIFT_TOLERANCE_SECONDS;
}

/** Clock offset from one ping/pong: positive when the partner's clock is ahead. */
export function clockOffsetFrom(sentAt: number, partnerAt: number, receivedAt: number): number {
  return partnerAt - (sentAt + receivedAt) / 2;
}

export function formatPlayback(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  return `${minutes}:${String(whole % 60).padStart(2, "0")}`;
}
