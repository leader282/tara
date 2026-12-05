import type {
  DotsEdgeKind,
  GameSessionSummary,
  GuessMyAnswerAnswer,
  GuessMyAnswerQuestion,
  PlayGame,
  ThisOrThatAnswer,
  ThisOrThatPick,
  ThisOrThatQuestion,
} from "@/features/games/types";

export const TIC_TAC_TOE_LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function getPlayerIndex(players: readonly [string, string], userId: string | null | undefined): 0 | 1 | null {
  if (!userId) {
    return null;
  }
  if (players[0] === userId) {
    return 0;
  }
  return players[1] === userId ? 1 : null;
}

export function getTicTacToeMark(playerIndex: number): "✕" | "◯" {
  return playerIndex === 0 ? "✕" : "◯";
}

// Dots and boxes: a rows x cols grid of boxes has (rows + 1) x (cols + 1) dots. Horizontal line
// `index` runs from dot (r, c) to (r, c + 1); vertical line `index` runs from (r, c) to (r + 1, c).
export function getDotsEdgeEndpoints(
  kind: DotsEdgeKind,
  index: number,
  cols: number
): { row: number; col: number; toRow: number; toCol: number } {
  if (kind === "h") {
    const row = Math.floor(index / cols);
    const col = index % cols;
    return { row, col, toRow: row, toCol: col + 1 };
  }

  const row = Math.floor(index / (cols + 1));
  const col = index % (cols + 1);
  return { row, col, toRow: row + 1, toCol: col };
}

export type ThisOrThatRow = {
  question: ThisOrThatQuestion;
  myPick: ThisOrThatPick | null;
  partnerPick: ThisOrThatPick | null;
  matched: boolean;
};

export function summarizeThisOrThat(
  questions: readonly ThisOrThatQuestion[],
  mine: ThisOrThatAnswer | null,
  partner: ThisOrThatAnswer | null
): ThisOrThatRow[] {
  return questions.map((question, index) => {
    const myPick = mine?.picks[index] ?? null;
    const partnerPick = partner?.picks[index] ?? null;
    return { question, myPick, partnerPick, matched: myPick !== null && myPick === partnerPick };
  });
}

export function getThisOrThatOption(question: ThisOrThatQuestion, pick: ThisOrThatPick): { label: string; emoji?: string } {
  return pick === "a" ? { label: question.a, emoji: question.a_emoji } : { label: question.b, emoji: question.b_emoji };
}

export type GuessMyAnswerRow = {
  question: GuessMyAnswerQuestion;
  myAnswer: number | null;
  partnerAnswer: number | null;
  myGuess: number | null;
  partnerGuess: number | null;
  /** Did I guess the partner's answer? */
  iKnew: boolean;
  /** Did the partner guess mine? */
  theyKnew: boolean;
};

export function summarizeGuessMyAnswer(
  questions: readonly GuessMyAnswerQuestion[],
  mine: GuessMyAnswerAnswer | null,
  partner: GuessMyAnswerAnswer | null
): GuessMyAnswerRow[] {
  return questions.map((question, index) => {
    const myAnswer = mine?.mine[index] ?? null;
    const myGuess = mine?.guesses[index] ?? null;
    const partnerAnswer = partner?.mine[index] ?? null;
    const partnerGuess = partner?.guesses[index] ?? null;

    return {
      question,
      myAnswer,
      partnerAnswer,
      myGuess,
      partnerGuess,
      iKnew: myGuess !== null && myGuess === partnerAnswer,
      theyKnew: partnerGuess !== null && partnerGuess === myAnswer,
    };
  });
}

export type GameTurnStatus = "your_turn" | "their_turn" | "new";

/** Where an active round stands for this partner; finished and ended rounds start fresh. */
export function getSessionTurnStatus(
  summary: Pick<GameSessionSummary, "gameType" | "status" | "currentTurnUserId" | "submittedUserIds" | "createdBy">,
  userId: string | null | undefined
): GameTurnStatus {
  if (summary.status !== "active" || !userId) {
    return "new";
  }

  switch (summary.gameType) {
    case "this_or_that":
    case "guess_my_answer":
    case "heart_to_heart":
    case "finish_sentence":
      return summary.submittedUserIds.includes(userId) ? "their_turn" : "your_turn";
    case "doodle_guess":
    case "two_truths":
    case "petals":
      return summary.createdBy === userId ? "their_turn" : "your_turn";
    case "tic_tac_toe":
    case "dots_and_boxes":
    case "connect_four":
    case "memory_match":
      return summary.currentTurnUserId === userId ? "your_turn" : "their_turn";
  }
}

function readNumber(record: Record<string, unknown> | null, key: string): number | null {
  const value = record?.[key];
  return typeof value === "number" ? value : null;
}

/** One line on how a finished round went, from this partner's point of view. */
export function describeGameOutcome(
  summary: Pick<GameSessionSummary, "gameType" | "status" | "winnerUserId" | "result" | "scores" | "players">,
  userId: string | null | undefined,
  partnerName: string
): string {
  if (summary.status === "cancelled") {
    return "Ended early";
  }

  switch (summary.gameType) {
    case "this_or_that": {
      const matches = readNumber(summary.result, "matches");
      const total = readNumber(summary.result, "total");
      return matches !== null && total !== null ? `Matched on ${matches} of ${total}` : "Both picks revealed";
    }
    case "guess_my_answer": {
      const correct = summary.result?.correct;
      const total = readNumber(summary.result, "total");
      if (correct && typeof correct === "object" && total !== null) {
        const knownCount = Object.values(correct as Record<string, unknown>).reduce<number>(
          (sum, value) => sum + (typeof value === "number" ? value : 0),
          0
        );
        return `Guessed ${knownCount} of ${total * 2} between you`;
      }
      return "Both answers revealed";
    }
    case "doodle_guess": {
      const word = typeof summary.result?.word === "string" ? summary.result.word : null;
      const guessed = summary.result?.guessed === true;
      if (!word) {
        return "Doodle revealed";
      }
      return guessed ? `Guessed "${word}"` : `The word was "${word}"`;
    }
    case "petals": {
      const word = typeof summary.result?.word === "string" ? summary.result.word : null;
      if (!word) {
        return "Word revealed";
      }
      return summary.result?.guessed === true ? `Saved the flower: "${word}"` : `The word was "${word}"`;
    }
    case "two_truths":
      if (!summary.result) {
        return "Lie revealed";
      }
      return summary.result.guessed === true ? "Spotted the lie" : "The lie slipped past";
    case "heart_to_heart": {
      const total = readNumber(summary.result, "total");
      return total !== null ? `Answered ${total} questions together` : "Answers revealed";
    }
    case "finish_sentence": {
      const total = readNumber(summary.result, "total");
      return total !== null ? `Finished ${total} sentences for each other` : "Sentences revealed";
    }
    case "tic_tac_toe":
    case "connect_four":
    case "memory_match":
    case "dots_and_boxes": {
      const winner =
        summary.winnerUserId === null ? "A draw" : summary.winnerUserId === userId ? "You won" : `${partnerName} won`;
      if ((summary.gameType === "dots_and_boxes" || summary.gameType === "memory_match") && summary.scores && summary.players) {
        const mineIndex = getPlayerIndex(summary.players, userId) ?? 0;
        return `${winner} · ${summary.scores[mineIndex]}–${summary.scores[mineIndex === 0 ? 1 : 0]}`;
      }
      return winner;
    }
  }
}

export function findActiveSession(
  sessions: readonly GameSessionSummary[],
  game: PlayGame
): GameSessionSummary | null {
  return sessions.find((session) => session.gameType === game && session.status === "active") ?? null;
}

export function getRecentQuestionIds(sessions: readonly GameSessionSummary[], game: PlayGame): Set<string> {
  return new Set(sessions.filter((session) => session.gameType === game).flatMap((session) => session.questionIds));
}

// Connect Four ----------------------------------------------------------------------------------

/** The cell a piece dropped in this column would land in, or null if the column is full. */
export function getConnectFourDropCell(board: readonly number[], cols: number, col: number): number | null {
  const rows = Math.floor(board.length / cols);
  for (let row = rows - 1; row >= 0; row -= 1) {
    const cell = row * cols + col;
    if (board[cell] === -1) {
      return cell;
    }
  }
  return null;
}

// Finish my sentence ----------------------------------------------------------------------------

export const SENTENCE_RATING_LABELS = ["Not quite", "Close", "Nailed it"] as const;

/** Points out of 2 per sentence, from the ratings the partner gave this user's guesses. */
export function scoreSentenceGuesses(ratings: readonly number[] | undefined): number | null {
  return ratings ? ratings.reduce((sum, rating) => sum + rating, 0) : null;
}

// Petals ----------------------------------------------------------------------------------------

export function petalsRemaining(state: { misses: number; max_misses: number }): number {
  return Math.max(state.max_misses - state.misses, 0);
}

export function normalizePetalsWord(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isValidPetalsWord(value: string): boolean {
  const word = normalizePetalsWord(value);
  return word.length >= 2 && word.length <= 24 && /^[a-z][a-z '-]*[a-z]$/.test(word) && word.replace(/[^a-z]/g, "").length >= 2;
}

// Doodles ---------------------------------------------------------------------------------------

export function doodlePointsToPath(points: readonly number[]): string {
  if (points.length < 2) {
    return "";
  }

  let path = `M${points[0]} ${points[1]}`;
  // A tap leaves a single point; repeat it so the round cap draws a dot.
  if (points.length === 2) {
    return `${path} L${points[0]} ${points[1]}`;
  }

  for (let index = 2; index < points.length; index += 2) {
    path += ` L${points[index]} ${points[index + 1]}`;
  }
  return path;
}

export function doodlePathLength(points: readonly number[]): number {
  let length = 0;
  for (let index = 2; index < points.length; index += 2) {
    length += Math.hypot(points[index] - points[index - 2], points[index + 1] - points[index - 1]);
  }
  return length;
}

export function countDoodleCoordinates(strokes: readonly { p: readonly number[] }[]): number {
  return strokes.reduce((total, stroke) => total + stroke.p.length, 0);
}
