import type {
  GAME_SESSION_STATUSES,
  GAME_SESSION_TYPES,
  PLAY_GAMES,
} from "@/features/games/constants";

export type GameType = (typeof GAME_SESSION_TYPES)[number];
export type PlayGame = (typeof PLAY_GAMES)[number];
export type GameSessionStatus = (typeof GAME_SESSION_STATUSES)[number];

export type ThisOrThatQuestion = {
  id: string;
  a: string;
  b: string;
  a_emoji?: string;
  b_emoji?: string;
};

export type GuessMyAnswerQuestion = {
  id: string;
  prompt: string;
  options: string[];
};

export type ThisOrThatPick = "a" | "b";

export type ThisOrThatAnswer = { picks: ThisOrThatPick[] };
export type GuessMyAnswerAnswer = { mine: number[]; guesses: number[] };
export type DoodleAnswer = { word: string };

export type DoodleStroke = {
  /** Hex color. */
  c: string;
  /** Width on the 1000-unit grid. */
  w: number;
  /** Flat x, y pairs on the 1000-unit grid. */
  p: number[];
};

export type DoodleGuess = { text: string; correct: boolean };

export type DotsEdgeKind = "h" | "v";

export type ThisOrThatState = {
  questions: ThisOrThatQuestion[];
  result?: { matches: number; total: number };
};

export type GuessMyAnswerState = {
  questions: GuessMyAnswerQuestion[];
  result?: { correct: Record<string, number>; total: number };
};

export type TicTacToeState = {
  players: [string, string];
  /** -1 for empty, otherwise the index of the player in `players`. */
  board: number[];
  winning_line?: number[];
  last_move?: { cell: number; player: number };
};

export type DotsAndBoxesState = {
  players: [string, string];
  rows: number;
  cols: number;
  h: number[];
  v: number[];
  boxes: number[];
  scores: [number, number];
  last_move?: { edge: DotsEdgeKind; index: number; player: number; boxes: number };
};

export type DoodleState = {
  strokes: DoodleStroke[];
  word_pattern: string;
  guesses: DoodleGuess[];
  max_guesses: number;
  result?: { guessed: boolean; word: string };
};

type GameSessionBase = {
  id: string;
  coupleId: string;
  status: GameSessionStatus;
  createdBy: string | null;
  currentTurnUserId: string | null;
  winnerUserId: string | null;
  submittedUserIds: string[];
  moveCount: number;
  lastMoveAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ThisOrThatSession = GameSessionBase & { gameType: "this_or_that"; state: ThisOrThatState };
export type GuessMyAnswerSession = GameSessionBase & { gameType: "guess_my_answer"; state: GuessMyAnswerState };
export type DoodleSession = GameSessionBase & { gameType: "doodle_guess"; state: DoodleState };
export type TicTacToeSession = GameSessionBase & { gameType: "tic_tac_toe"; state: TicTacToeState };
export type DotsAndBoxesSession = GameSessionBase & { gameType: "dots_and_boxes"; state: DotsAndBoxesState };

export type GameSession =
  | ThisOrThatSession
  | GuessMyAnswerSession
  | DoodleSession
  | TicTacToeSession
  | DotsAndBoxesSession;

export type TurnBasedSession = TicTacToeSession | DotsAndBoxesSession;

/** The answers this partner can see: always their own, and the partner's once the round is over. */
export type GameAnswers<TAnswer> = {
  mine: TAnswer | null;
  partner: TAnswer | null;
};

export type GameSessionDetail =
  | { gameType: "this_or_that"; session: ThisOrThatSession; answers: GameAnswers<ThisOrThatAnswer> }
  | { gameType: "guess_my_answer"; session: GuessMyAnswerSession; answers: GameAnswers<GuessMyAnswerAnswer> }
  | { gameType: "doodle_guess"; session: DoodleSession; answers: GameAnswers<DoodleAnswer> }
  | { gameType: "tic_tac_toe"; session: TicTacToeSession }
  | { gameType: "dots_and_boxes"; session: DotsAndBoxesSession };

/** A light summary for the Play tab, without strokes or questions. */
export type GameSessionSummary = {
  id: string;
  gameType: GameType;
  status: GameSessionStatus;
  createdBy: string | null;
  currentTurnUserId: string | null;
  winnerUserId: string | null;
  submittedUserIds: string[];
  moveCount: number;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  result: Record<string, unknown> | null;
  scores: [number, number] | null;
  players: [string, string] | null;
  questionIds: string[];
};

export type StartGameResult = { gameSessionId: string; created: boolean };

export type TapTogetherInviteOutcome = "sent" | "muted" | "quiet_hours" | "already_invited";
