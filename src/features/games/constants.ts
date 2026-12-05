export const GAME_SESSION_TYPES = [
  "this_or_that",
  "guess_my_answer",
  "doodle_guess",
  "tic_tac_toe",
  "dots_and_boxes",
  "connect_four",
  "memory_match",
  "two_truths",
  "petals",
  "heart_to_heart",
  "finish_sentence",
] as const;

export const PLAY_GAMES = [...GAME_SESSION_TYPES, "tap_together"] as const;

type PlayGame = (typeof PLAY_GAMES)[number];

// This or That lives on as the quick picks inside Guess my answer, and Connect Four replaced
// tic-tac-toe. Their old rounds still open from history.
export const PLAY_HUB_SECTIONS: readonly { title: string; games: readonly PlayGame[] }[] = [
  { title: "Get to know each other", games: ["guess_my_answer", "heart_to_heart", "finish_sentence", "two_truths"] },
  { title: "Draw and guess", games: ["doodle_guess", "petals"] },
  { title: "Head to head", games: ["connect_four", "memory_match", "dots_and_boxes"] },
  { title: "Right now, together", games: ["tap_together"] },
];

export const PLAY_HUB_GAMES: readonly PlayGame[] = PLAY_HUB_SECTIONS.flatMap((section) => section.games);

export const GAME_SESSION_STATUSES = ["active", "finished", "cancelled"] as const;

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
  heart_to_heart: {
    name: "Heart to heart",
    emoji: "💞",
    tagline: "Sweet to spicy questions. Read each other's answers.",
    tint: "#FDE8F0",
    accent: "#C2416F",
    pace: "In your own time",
  },
  finish_sentence: {
    name: "Finish my sentence",
    emoji: "✍️",
    tagline: "Finish it for you, then for them.",
    tint: "#EAF1FB",
    accent: "#3D68A8",
    pace: "In your own time",
  },
  two_truths: {
    name: "Two truths and a lie",
    emoji: "🤥",
    tagline: "Tell three things. They spot the lie.",
    tint: "#FFF0DE",
    accent: "#B5651D",
    pace: "Take turns",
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
  petals: {
    name: "Petals",
    emoji: "🌸",
    tagline: "Guess their word before the petals fall.",
    tint: "#FBE9F3",
    accent: "#B04E8A",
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
  connect_four: {
    name: "Connect Four",
    emoji: "🔴",
    tagline: "Drop pieces. Four in a row wins.",
    tint: "#FDE7E4",
    accent: "#C0453A",
    pace: "Take turns",
  },
  memory_match: {
    name: "Memory match",
    emoji: "🃏",
    tagline: "Flip two cards. Find a pair, go again.",
    tint: "#EEE8FB",
    accent: "#6A4FC2",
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
export const QUICK_PICKS_PER_ROUND = 2;
export const PROMPTS_PER_ROUND = 3;
export const RECENT_GAME_SESSIONS_LIMIT = 24;

export const HEART_TO_HEART_ANSWER_MAX = 400;
export const FINISH_SENTENCE_ANSWER_MAX = 120;
export const TWO_TRUTHS_STATEMENT_MAX = 140;

export const CONNECT_FOUR_ROWS = 6;
export const CONNECT_FOUR_COLS = 7;

export const PETALS_WORD_MAX = 24;
export const PETALS_ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

export const DOODLE_GRID_SIZE = 1000;
export const DOODLE_MAX_STROKES = 300;
export const DOODLE_MAX_COORDINATES = 16000;

export const DOODLE_COLORS = [
  "#231A16",
  "#7A6E68",
  "#B8524A",
  "#E2553F",
  "#F08A2C",
  "#F2C230",
  "#8DC63F",
  "#2E7D57",
  "#2BA8A0",
  "#4FA3E0",
  "#3F6FB0",
  "#6B55C7",
  "#B25FC9",
  "#EC7FAE",
  "#8A5A3B",
  "#F3C9A5",
] as const;

/** The canvas is white, so the eraser paints white strokes. */
export const DOODLE_ERASER_COLOR = "#ffffff";

export const DOODLE_BRUSHES = [
  { label: "Fine", width: 6 },
  { label: "Medium", width: 14 },
  { label: "Bold", width: 24 },
  { label: "Huge", width: 40 },
] as const;

/** Seconds; null means no timer. The server accepts only these. */
export const DOODLE_TIMER_OPTIONS = [null, 30, 60, 90] as const;
export const DOODLE_CHOICE_COUNT = 4;

// Tap together: how long both partners hold before it blooms, and how often touches are sent.
export const TAP_TOGETHER_BLOOM_MS = 3000;
export const TAP_TOGETHER_HEARTBEAT_MS = 900;
export const TAP_TOGETHER_MOVE_THROTTLE_MS = 60;
