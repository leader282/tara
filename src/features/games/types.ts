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

export type DoodleTimer = 30 | 60 | 90;

export type DoodleOptions = {
  drawSeconds: DoodleTimer | null;
  guessSeconds: DoodleTimer | null;
  /** Pick from four words instead of typing. */
  choices: boolean;
};

export type DoodleState = {
  strokes: DoodleStroke[];
  word_pattern: string;
  guesses: DoodleGuess[];
  max_guesses: number;
  choices?: string[];
  draw_seconds?: number;
  guess_seconds?: number;
  /** ISO time the guess timer runs out, set when the guesser first opens the round. */
  guess_deadline?: string;
  result?: { guessed: boolean; word: string; timed_out?: boolean };
};

export type PromptQuestion = { id: string; prompt: string };

export type HeartToHeartLevel = "light" | "deep" | "spicy";

export type HeartToHeartState = {
  level: HeartToHeartLevel;
  questions: PromptQuestion[];
  result?: { total: number };
};
export type HeartToHeartAnswer = { answers: string[] };

/** 0 not quite, 1 close, 2 nailed it. */
export type SentenceRating = 0 | 1 | 2;

export type FinishSentenceState = {
  questions: PromptQuestion[];
  /** Keyed by the partner who rated the other's guesses about them. */
  ratings: Record<string, SentenceRating[]>;
  result?: { total: number };
};
export type FinishSentenceAnswer = { mine: string[]; guesses: string[] };

export type ConnectFourState = {
  players: [string, string];
  rows: number;
  cols: number;
  /** -1 for empty, otherwise the player index. Row 0 is the top. */
  board: number[];
  winning_line?: number[];
  last_move?: { cell: number; col: number; player: number };
};

export type MemoryMatchState = {
  players: [string, string];
  /** The symbol on each matched card; null while it's face down. */
  cards: (string | null)[];
  /** -1 until matched, then the player index who found it. */
  matched: number[];
  scores: [number, number];
  face_up?: { card: number; symbol: string };
  last_turn?: { cards: [number, number]; symbols: [string, string]; matched: boolean; player: number };
};

export type TwoTruthsState = {
  statements: [string, string, string];
  guess?: number;
  result?: { guessed: boolean; lie: number };
};
export type TwoTruthsAnswer = { lie: number };

export type PetalsState = {
  pattern: string;
  hint?: string;
  letters: string[];
  misses: number;
  max_misses: number;
  attempts: string[];
  result?: { guessed: boolean; word: string };
};
export type PetalsAnswer = { word: string };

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
export type ConnectFourSession = GameSessionBase & { gameType: "connect_four"; state: ConnectFourState };
export type MemoryMatchSession = GameSessionBase & { gameType: "memory_match"; state: MemoryMatchState };
export type TwoTruthsSession = GameSessionBase & { gameType: "two_truths"; state: TwoTruthsState };
export type PetalsSession = GameSessionBase & { gameType: "petals"; state: PetalsState };
export type HeartToHeartSession = GameSessionBase & { gameType: "heart_to_heart"; state: HeartToHeartState };
export type FinishSentenceSession = GameSessionBase & { gameType: "finish_sentence"; state: FinishSentenceState };

export type GameSession =
  | ThisOrThatSession
  | GuessMyAnswerSession
  | DoodleSession
  | TicTacToeSession
  | DotsAndBoxesSession
  | ConnectFourSession
  | MemoryMatchSession
  | TwoTruthsSession
  | PetalsSession
  | HeartToHeartSession
  | FinishSentenceSession;

export type TurnBasedSession = TicTacToeSession | DotsAndBoxesSession | ConnectFourSession | MemoryMatchSession;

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
  | { gameType: "dots_and_boxes"; session: DotsAndBoxesSession }
  | { gameType: "connect_four"; session: ConnectFourSession }
  | { gameType: "memory_match"; session: MemoryMatchSession }
  | { gameType: "two_truths"; session: TwoTruthsSession; answers: GameAnswers<TwoTruthsAnswer> }
  | { gameType: "petals"; session: PetalsSession; answers: GameAnswers<PetalsAnswer> }
  | { gameType: "heart_to_heart"; session: HeartToHeartSession; answers: GameAnswers<HeartToHeartAnswer> }
  | { gameType: "finish_sentence"; session: FinishSentenceSession; answers: GameAnswers<FinishSentenceAnswer> };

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
