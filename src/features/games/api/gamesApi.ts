import type { PostgrestError } from "@supabase/supabase-js";

import { RECENT_GAME_SESSIONS_LIMIT } from "@/features/games/constants";
import {
  connectFourStateSchema,
  doodleAnswerSchema,
  doodleGuessSchema,
  doodleStateSchema,
  doodleWordSchema,
  dotsAndBoxesStateSchema,
  finishSentenceAnswerSchema,
  finishSentenceStateSchema,
  gameAnswerRowSchema,
  gameIdSchema,
  gameSessionRowSchema,
  gameSessionSummaryRowSchema,
  guessMyAnswerAnswerSchema,
  guessMyAnswerStateSchema,
  heartToHeartAnswerSchema,
  heartToHeartStateSchema,
  memoryMatchStateSchema,
  petalsAnswerSchema,
  petalsStateSchema,
  secretGuessResultRowSchema,
  startGameResultRowSchema,
  tapTogetherInviteOutcomeSchema,
  thisOrThatAnswerSchema,
  thisOrThatStateSchema,
  ticTacToeStateSchema,
  twoTruthsAnswerSchema,
  twoTruthsStateSchema,
} from "@/features/games/schemas";
import type {
  DoodleOptions,
  DoodleStroke,
  DotsEdgeKind,
  FinishSentenceAnswer,
  GameAnswers,
  GameSession,
  GameSessionDetail,
  GameSessionSummary,
  GameType,
  GuessMyAnswerAnswer,
  GuessMyAnswerQuestion,
  HeartToHeartAnswer,
  HeartToHeartLevel,
  PromptQuestion,
  SentenceRating,
  StartGameResult,
  TapTogetherInviteOutcome,
  ThisOrThatAnswer,
  ThisOrThatQuestion,
} from "@/features/games/types";
import { GameActionError, toGameActionError } from "@/lib/errors/gameErrorMessages";
import type { Json } from "@/lib/supabase/database.types";
import { supabase } from "@/lib/supabase/client";

const SESSION_SELECT = `
  id,
  couple_id,
  game_type,
  status,
  created_by,
  current_turn_user_id,
  winner_user_id,
  submitted_user_ids,
  state,
  move_count,
  last_move_at,
  finished_at,
  created_at,
  updated_at
`;

// Strokes can be large, so the Play tab only reads the parts of each round it shows.
const SUMMARY_SELECT = `
  id,
  game_type,
  status,
  created_by,
  current_turn_user_id,
  winner_user_id,
  submitted_user_ids,
  move_count,
  finished_at,
  created_at,
  updated_at,
  result:state->result,
  scores:state->scores,
  players:state->players,
  questions:state->questions
`;

function throwIfGameError(error: PostgrestError | null): void {
  if (error) {
    throw toGameActionError(error);
  }
}

function toSession(rowInput: unknown): GameSession {
  const row = gameSessionRowSchema.parse(rowInput);
  const base = {
    id: row.id,
    coupleId: row.couple_id,
    status: row.status,
    createdBy: row.created_by,
    currentTurnUserId: row.current_turn_user_id,
    winnerUserId: row.winner_user_id,
    submittedUserIds: row.submitted_user_ids,
    moveCount: row.move_count,
    lastMoveAt: row.last_move_at,
    finishedAt: row.finished_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  switch (row.game_type) {
    case "this_or_that":
      return { ...base, gameType: row.game_type, state: thisOrThatStateSchema.parse(row.state) };
    case "guess_my_answer":
      return { ...base, gameType: row.game_type, state: guessMyAnswerStateSchema.parse(row.state) };
    case "doodle_guess":
      return { ...base, gameType: row.game_type, state: doodleStateSchema.parse(row.state) };
    case "tic_tac_toe":
      return { ...base, gameType: row.game_type, state: ticTacToeStateSchema.parse(row.state) };
    case "dots_and_boxes":
      return { ...base, gameType: row.game_type, state: dotsAndBoxesStateSchema.parse(row.state) };
    case "connect_four":
      return { ...base, gameType: row.game_type, state: connectFourStateSchema.parse(row.state) };
    case "memory_match":
      return { ...base, gameType: row.game_type, state: memoryMatchStateSchema.parse(row.state) };
    case "two_truths":
      return { ...base, gameType: row.game_type, state: twoTruthsStateSchema.parse(row.state) };
    case "petals":
      return { ...base, gameType: row.game_type, state: petalsStateSchema.parse(row.state) };
    case "heart_to_heart":
      return { ...base, gameType: row.game_type, state: heartToHeartStateSchema.parse(row.state) };
    case "finish_sentence":
      return { ...base, gameType: row.game_type, state: finishSentenceStateSchema.parse(row.state) };
  }
}

function splitAnswers<TAnswer>(
  rows: { user_id: string; answer: unknown }[],
  currentUserId: string,
  parse: (answer: unknown) => TAnswer
): GameAnswers<TAnswer> {
  const mine = rows.find((row) => row.user_id === currentUserId);
  const partner = rows.find((row) => row.user_id !== currentUserId);
  return {
    mine: mine ? parse(mine.answer) : null,
    partner: partner ? parse(partner.answer) : null,
  };
}

export async function getGameSessionSummaries(coupleId: string): Promise<GameSessionSummary[]> {
  try {
    const parsedCoupleId = gameIdSchema.parse(coupleId);
    const { data, error } = await supabase
      .from("game_sessions")
      .select(SUMMARY_SELECT)
      .eq("couple_id", parsedCoupleId)
      .order("updated_at", { ascending: false })
      .limit(RECENT_GAME_SESSIONS_LIMIT);

    throwIfGameError(error);

    return (data ?? []).map((rowInput) => {
      const row = gameSessionSummaryRowSchema.parse(rowInput);
      return {
        id: row.id,
        gameType: row.game_type,
        status: row.status,
        createdBy: row.created_by,
        currentTurnUserId: row.current_turn_user_id,
        winnerUserId: row.winner_user_id,
        submittedUserIds: row.submitted_user_ids,
        moveCount: row.move_count,
        finishedAt: row.finished_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        result: row.result,
        scores: row.scores,
        players: row.players,
        questionIds: (row.questions ?? []).map((question) => question.id),
      };
    });
  } catch (error) {
    throw toGameActionError(error);
  }
}

export async function getGameSessionDetail(sessionId: string, currentUserId: string): Promise<GameSessionDetail> {
  try {
    const parsedSessionId = gameIdSchema.parse(sessionId);
    const { data, error } = await supabase
      .from("game_sessions")
      .select(SESSION_SELECT)
      .eq("id", parsedSessionId)
      .maybeSingle();

    throwIfGameError(error);
    if (!data) {
      throw new GameActionError("not_found");
    }

    const session = toSession(data);

    switch (session.gameType) {
      case "tic_tac_toe":
        return { gameType: session.gameType, session };
      case "dots_and_boxes":
        return { gameType: session.gameType, session };
      case "connect_four":
        return { gameType: session.gameType, session };
      case "memory_match":
        return { gameType: session.gameType, session };
      default:
        break;
    }

    const { data: answerRows, error: answersError } = await supabase
      .from("game_answers")
      .select("user_id, answer")
      .eq("game_session_id", parsedSessionId);

    throwIfGameError(answersError);
    const rows = (answerRows ?? []).map((row) => gameAnswerRowSchema.parse(row));

    switch (session.gameType) {
      case "this_or_that":
        return {
          gameType: session.gameType,
          session,
          answers: splitAnswers(rows, currentUserId, (answer) => thisOrThatAnswerSchema.parse(answer)),
        };
      case "guess_my_answer":
        return {
          gameType: session.gameType,
          session,
          answers: splitAnswers(rows, currentUserId, (answer) => guessMyAnswerAnswerSchema.parse(answer)),
        };
      case "doodle_guess":
        return {
          gameType: session.gameType,
          session,
          answers: splitAnswers(rows, currentUserId, (answer) => doodleAnswerSchema.parse(answer)),
        };
      case "two_truths":
        return {
          gameType: session.gameType,
          session,
          answers: splitAnswers(rows, currentUserId, (answer) => twoTruthsAnswerSchema.parse(answer)),
        };
      case "petals":
        return {
          gameType: session.gameType,
          session,
          answers: splitAnswers(rows, currentUserId, (answer) => petalsAnswerSchema.parse(answer)),
        };
      case "heart_to_heart":
        return {
          gameType: session.gameType,
          session,
          answers: splitAnswers(rows, currentUserId, (answer) => heartToHeartAnswerSchema.parse(answer)),
        };
      case "finish_sentence":
        return {
          gameType: session.gameType,
          session,
          answers: splitAnswers(rows, currentUserId, (answer) => finishSentenceAnswerSchema.parse(answer)),
        };
      default:
        throw new GameActionError("not_found");
    }
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type StartGameInput =
  | { gameType: "this_or_that"; questions: ThisOrThatQuestion[] }
  | { gameType: "guess_my_answer"; questions: GuessMyAnswerQuestion[] }
  | { gameType: "heart_to_heart"; level: HeartToHeartLevel; questions: PromptQuestion[] }
  | { gameType: "finish_sentence"; questions: PromptQuestion[] }
  | { gameType: "tic_tac_toe" | "dots_and_boxes" | "connect_four" | "memory_match" };

function toStartContent(input: StartGameInput): Json {
  switch (input.gameType) {
    case "heart_to_heart":
      return { level: input.level, questions: input.questions };
    case "this_or_that":
    case "guess_my_answer":
    case "finish_sentence":
      return { questions: input.questions };
    default:
      return {};
  }
}

export async function startGameSession(input: StartGameInput): Promise<StartGameResult> {
  try {
    const content = toStartContent(input);
    const { data, error } = await supabase.rpc("start_game_session", {
      p_game_type: input.gameType,
      p_content: content,
    });

    throwIfGameError(error);
    const row = startGameResultRowSchema.parse(data?.[0]);
    return { gameSessionId: row.game_session_id, created: row.created };
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type SubmitGameAnswerInput = {
  sessionId: string;
  answer: ThisOrThatAnswer | GuessMyAnswerAnswer | HeartToHeartAnswer | FinishSentenceAnswer;
};

export async function submitGameAnswer({ sessionId, answer }: SubmitGameAnswerInput): Promise<"active" | "finished"> {
  try {
    const { data, error } = await supabase.rpc("submit_game_answer", {
      p_game_session_id: gameIdSchema.parse(sessionId),
      p_answer: answer,
    });

    throwIfGameError(error);
    return data?.[0]?.status === "finished" ? "finished" : "active";
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type GameMove = { cell: number } | { edge: DotsEdgeKind; index: number } | { col: number } | { card: number };

export async function playGameMove({ sessionId, move }: { sessionId: string; move: GameMove }): Promise<void> {
  try {
    const { error } = await supabase.rpc("play_game_move", {
      p_game_session_id: gameIdSchema.parse(sessionId),
      p_move: move,
    });

    throwIfGameError(error);
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type StartDoodleInput = {
  word: string;
  strokes: DoodleStroke[];
  options?: DoodleOptions;
  /** The other three words when guessing is pick-from-four. */
  decoys?: string[];
};

export async function startDoodleRound({ word, strokes, options, decoys = [] }: StartDoodleInput): Promise<string> {
  try {
    const cleanWord = doodleWordSchema.parse(word);
    const roundOptions: Record<string, Json> = {};
    if (options?.drawSeconds) {
      roundOptions.draw_seconds = options.drawSeconds;
    }
    if (options?.guessSeconds) {
      roundOptions.guess_seconds = options.guessSeconds;
    }
    if (options?.choices) {
      roundOptions.choices = [cleanWord, ...decoys];
    }
    const { data, error } = await supabase.rpc("start_doodle_round", {
      p_word: cleanWord,
      p_strokes: strokes,
      p_options: roundOptions,
    });

    throwIfGameError(error);
    const sessionId = data?.[0]?.game_session_id;
    if (!sessionId) {
      throw new GameActionError("unknown");
    }
    return sessionId;
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type DoodleGuessResult = { isCorrect: boolean; guessesLeft: number; finished: boolean };

export async function submitDoodleGuess({ sessionId, guess }: { sessionId: string; guess: string }): Promise<DoodleGuessResult> {
  try {
    const { data, error } = await supabase.rpc("submit_doodle_guess", {
      p_game_session_id: gameIdSchema.parse(sessionId),
      p_guess: doodleGuessSchema.parse(guess),
    });

    throwIfGameError(error);
    const row = data?.[0];
    if (!row) {
      throw new GameActionError("unknown");
    }
    return { isCorrect: row.is_correct, guessesLeft: row.guesses_left, finished: row.status === "finished" };
  } catch (error) {
    throw toGameActionError(error);
  }
}

/** Starts the guess timer the first time the guesser opens a timed round. Returns the deadline. */
export async function openDoodleRound(sessionId: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.rpc("open_doodle_round", { p_game_session_id: gameIdSchema.parse(sessionId) });
    throwIfGameError(error);
    return data ?? null;
  } catch (error) {
    throw toGameActionError(error);
  }
}

/** Ends a timed round once its timer has run out. Returns the round's status afterwards. */
export async function expireDoodleRound(sessionId: string): Promise<string> {
  try {
    const { data, error } = await supabase.rpc("expire_doodle_round", { p_game_session_id: gameIdSchema.parse(sessionId) });
    throwIfGameError(error);
    return data ?? "active";
  } catch (error) {
    throw toGameActionError(error);
  }
}

export async function inviteToWatchDoodle(): Promise<TapTogetherInviteOutcome> {
  try {
    const { data, error } = await supabase.rpc("invite_partner_to_watch_doodle");
    throwIfGameError(error);
    return tapTogetherInviteOutcomeSchema.parse(data);
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type SecretRoundInput =
  | { gameType: "two_truths"; statements: [string, string, string]; lie: number }
  | { gameType: "petals"; word: string; hint?: string };

export async function startSecretRound(input: SecretRoundInput): Promise<string> {
  try {
    const content: Json =
      input.gameType === "two_truths"
        ? { statements: input.statements.map((statement) => statement.trim()), lie: input.lie }
        : { word: input.word.trim(), ...(input.hint ? { hint: input.hint } : {}) };
    const { data, error } = await supabase.rpc("start_secret_round", {
      p_game_type: input.gameType,
      p_content: content,
    });

    throwIfGameError(error);
    const sessionId = data?.[0]?.game_session_id;
    if (!sessionId) {
      throw new GameActionError("unknown");
    }
    return sessionId;
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type SecretGuess = { index: number } | { letter: string } | { word: string };
export type SecretGuessResult = { isCorrect: boolean; finished: boolean };

export async function submitSecretGuess({ sessionId, guess }: { sessionId: string; guess: SecretGuess }): Promise<SecretGuessResult> {
  try {
    const { data, error } = await supabase.rpc("submit_secret_guess", {
      p_game_session_id: gameIdSchema.parse(sessionId),
      p_guess: guess,
    });

    throwIfGameError(error);
    const row = secretGuessResultRowSchema.parse(data?.[0]);
    return { isCorrect: row.is_correct, finished: row.status === "finished" };
  } catch (error) {
    throw toGameActionError(error);
  }
}

export async function rateFinishSentence({ sessionId, ratings }: { sessionId: string; ratings: SentenceRating[] }): Promise<void> {
  try {
    const { error } = await supabase.rpc("rate_finish_sentence", {
      p_game_session_id: gameIdSchema.parse(sessionId),
      p_ratings: ratings,
    });

    throwIfGameError(error);
  } catch (error) {
    throw toGameActionError(error);
  }
}

export async function cancelGameSession(sessionId: string): Promise<void> {
  try {
    const { error } = await supabase.rpc("cancel_game_session", {
      p_game_session_id: gameIdSchema.parse(sessionId),
    });

    throwIfGameError(error);
  } catch (error) {
    throw toGameActionError(error);
  }
}

export async function inviteToTapTogether(): Promise<TapTogetherInviteOutcome> {
  try {
    const { data, error } = await supabase.rpc("invite_partner_to_tap_together");
    throwIfGameError(error);
    return tapTogetherInviteOutcomeSchema.parse(data);
  } catch (error) {
    throw toGameActionError(error);
  }
}

export async function recordTapTogether(heldSeconds: number): Promise<void> {
  try {
    const { error } = await supabase.rpc("record_tap_together", {
      p_held_seconds: Math.max(1, Math.round(heldSeconds)),
    });

    throwIfGameError(error);
  } catch (error) {
    throw toGameActionError(error);
  }
}

export function isTurnBasedGame(
  gameType: GameType
): gameType is "tic_tac_toe" | "dots_and_boxes" | "connect_four" | "memory_match" {
  return (
    gameType === "tic_tac_toe" ||
    gameType === "dots_and_boxes" ||
    gameType === "connect_four" ||
    gameType === "memory_match"
  );
}
