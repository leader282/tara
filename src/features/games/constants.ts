export const GAME_SESSION_TYPES = [
  "this_or_that",
  "guess_my_answer",
  "doodle_guess",
  "tic_tac_toe",
  "dots_and_boxes",
] as const;

export const PLAY_GAMES = [
  "this_or_that",
  "guess_my_answer",
  "tap_together",
  "doodle_guess",
  "tic_tac_toe",
  "dots_and_boxes",
] as const;

export const GAME_SESSION_STATUSES = ["active", "finished", "cancelled"] as const;

type PlayGame = (typeof PLAY_GAMES)[number];

export type GameDetails = {
  name: string;
  emoji: string;
  tagline: string;
  tint: string;
  accent: string;
  pace: string;
};

export const GAME_DETAILS: Record<PlayGame, GameDetails> = {
  this_or_that: {
    name: "This or That",
    emoji: "🌗",
    tagline: "Pick a side, then see where you meet.",
    tint: "#EFEAFB",
    accent: "#6B55C7",
    pace: "In your own time",
  },
  guess_my_answer: {
    name: "Guess my answer",
    emoji: "💭",
    tagline: "Answer for you, guess for them.",
    tint: "#FCE6EC",
    accent: "#B83E66",
    pace: "In your own time",
  },
  tap_together: {
    name: "Tap together",
    emoji: "🫶",
    tagline: "Hold the screen at the same moment.",
    tint: "#FCEBDD",
    accent: "#B8692A",
    pace: "Live, both of you",
  },
  doodle_guess: {
    name: "Doodle and guess",
    emoji: "✏️",
    tagline: "Draw a secret word for them to guess.",
    tint: "#FDF3D5",
    accent: "#A57A0B",
    pace: "Take turns",
  },
  tic_tac_toe: {
    name: "Tic-tac-toe",
    emoji: "⭕",
    tagline: "A quick classic, one move at a time.",
    tint: "#E6EFFA",
    accent: "#3F6FB0",
    pace: "Take turns",
  },
  dots_and_boxes: {
    name: "Dots and boxes",
    emoji: "🔲",
    tagline: "Close a box and you go again.",
    tint: "#E3F2EA",
    accent: "#2E7D57",
    pace: "Take turns",
  },
};

export const GAME_EMOJIS: readonly string[] = Object.values(GAME_DETAILS).map((details) => details.emoji);

export const QUESTIONS_PER_ROUND = 5;
export const RECENT_GAME_SESSIONS_LIMIT = 24;

export const DOODLE_GRID_SIZE = 1000;
export const DOODLE_MAX_STROKES = 300;
export const DOODLE_MAX_COORDINATES = 16000;
export const DOODLE_WORD_CHOICES = 3;

export const DOODLE_COLORS = ["#231A16", "#B8524A", "#3F6FB0", "#2E7D57", "#A57A0B", "#6B55C7"] as const;

export const DOODLE_BRUSHES = [
  { label: "Fine", width: 8 },
  { label: "Medium", width: 16 },
  { label: "Bold", width: 28 },
] as const;

// Tap together: how long both partners hold before it blooms, and how often touches are sent.
export const TAP_TOGETHER_BLOOM_MS = 3000;
export const TAP_TOGETHER_HEARTBEAT_MS = 900;
export const TAP_TOGETHER_MOVE_THROTTLE_MS = 60;
