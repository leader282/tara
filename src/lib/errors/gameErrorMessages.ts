import type { PostgrestError } from "@supabase/supabase-js";

export type GameErrorCode =
  | "no_active_couple"
  | "not_paired_yet"
  | "not_found"
  | "already_finished"
  | "not_your_turn"
  | "spot_taken"
  | "already_played"
  | "incomplete_answers"
  | "setup_failed"
  | "doodle_waiting"
  | "doodle_invalid"
  | "doodle_too_detailed"
  | "word_missing"
  | "drawer_cannot_guess"
  | "guess_missing"
  | "guess_too_long"
  | "letter_tried"
  | "statements_missing"
  | "lie_missing"
  | "petals_word_invalid"
  | "round_waiting"
  | "doodle_choices_invalid"
  | "doodle_options_invalid"
  | "doodle_pick_choice"
  | "network_error"
  | "unknown";

const gameErrorMessages: Record<GameErrorCode, string> = {
  no_active_couple: "Your couple space isn't active yet. Pair first to play together.",
  not_paired_yet: "Games open up once your partner has joined.",
  not_found: "We couldn't find that game. It may have ended.",
  already_finished: "This game has already finished.",
  not_your_turn: "It's not your turn yet.",
  spot_taken: "That spot was just taken. Pick another one.",
  already_played: "You've already played this round.",
  incomplete_answers: "Answer every question before sending.",
  setup_failed: "We couldn't set up this round. Please try again.",
  doodle_waiting: "A doodle is already waiting to be guessed. Finish that one first.",
  doodle_invalid: "This drawing can't be sent. Try drawing it again.",
  doodle_too_detailed: "This drawing is a little too detailed to send. Try fewer strokes.",
  word_missing: "Pick a word to draw.",
  drawer_cannot_guess: "Your partner does the guessing on this one.",
  guess_missing: "Type a guess first.",
  guess_too_long: "Keep your guess short.",
  letter_tried: "You've already tried that letter.",
  statements_missing: "Write all three statements first.",
  lie_missing: "Choose which one is the lie.",
  petals_word_invalid: "Use a word or short phrase with letters only.",
  round_waiting: "A round is already waiting to be guessed. Finish that one first.",
  doodle_choices_invalid: "We couldn't set up the four choices. Try another word.",
  doodle_options_invalid: "Those round settings aren't available. Try different ones.",
  doodle_pick_choice: "Pick one of the four words.",
  network_error: "Connection looks unstable right now. Please try again in a moment.",
  unknown: "We couldn't do that right now. Please try again.",
};

export class GameActionError extends Error {
  code: GameErrorCode;

  constructor(code: GameErrorCode = "unknown", message?: string) {
    super(message ?? gameErrorMessages[code]);
    this.name = "GameActionError";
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

const MESSAGE_CODES: [string[], GameErrorCode][] = [
  [["active couple required", "expected exactly one active couple", "row-level security", "permission denied"], "no_active_couple"],
  [["games need both partners"], "not_paired_yet"],
  [["game not found"], "not_found"],
  [["already finished"], "already_finished"],
  [["not your turn"], "not_your_turn"],
  [["letter is already taken"], "letter_tried"],
  [["already taken", "already drawn", "isn't on the board"], "spot_taken"],
  [["already played this round"], "already_played"],
  [["answer every question"], "incomplete_answers"],
  [["write three statements"], "statements_missing"],
  [["which one is the lie"], "lie_missing"],
  [["word with letters only"], "petals_word_invalid"],
  [["round is already waiting"], "round_waiting"],
  [["pick-from-four needs four words"], "doodle_choices_invalid"],
  [["round settings aren't available"], "doodle_options_invalid"],
  [["pick one of the four words"], "doodle_pick_choice"],
  [["questions", "unsupported game type", "played with moves", "played with answers"], "setup_failed"],
  [["doodle is already waiting"], "doodle_waiting"],
  [["too detailed"], "doodle_too_detailed"],
  [["can't be sent", "draw something before sending"], "doodle_invalid"],
  [["pick a word"], "word_missing"],
  [["only your partner can guess"], "drawer_cannot_guess"],
  [["type a guess"], "guess_missing"],
  [["keep your guess short"], "guess_too_long"],
];

function getGameErrorCodeFromPostgrest(error: PostgrestError): GameErrorCode {
  const searchableText = `${error.message} ${error.details ?? ""} ${error.hint ?? ""}`.toLowerCase();

  for (const [needles, code] of MESSAGE_CODES) {
    if (includesAny(searchableText, needles)) {
      return code;
    }
  }

  return "unknown";
}

export function getGameErrorMessage(code: GameErrorCode): string {
  return gameErrorMessages[code];
}

export function toGameActionError(error: unknown): GameActionError {
  if (error instanceof GameActionError) {
    return error;
  }

  if (isPostgrestError(error)) {
    return new GameActionError(getGameErrorCodeFromPostgrest(error));
  }

  if (error instanceof TypeError) {
    return new GameActionError("network_error");
  }

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    return new GameActionError(
      includesAny(message, ["network", "fetch", "connection", "timeout", "offline"]) ? "network_error" : "unknown"
    );
  }

  return new GameActionError("unknown");
}

export function toGameActionMessage(error: unknown): string {
  return toGameActionError(error).message;
}
