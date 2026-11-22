import type { PostgrestError } from "@supabase/supabase-js";

import { RECENT_GAME_SESSIONS_LIMIT } from "@/features/games/constants";
import {
  doodleAnswerSchema,
  doodleGuessSchema,
  doodleStateSchema,
  doodleWordSchema,
  dotsAndBoxesStateSchema,
  gameAnswerRowSchema,
  gameIdSchema,
  gameSessionRowSchema,
  gameSessionSummaryRowSchema,
  guessMyAnswerAnswerSchema,
  guessMyAnswerStateSchema,
  startGameResultRowSchema,
  tapTogetherInviteOutcomeSchema,
  thisOrThatAnswerSchema,
  thisOrThatStateSchema,
  ticTacToeStateSchema,
} from "@/features/games/schemas";
import type {
  DoodleStroke,
  DotsEdgeKind,
  GameAnswers,
  GameSession,
  GameSessionDetail,
  GameSessionSummary,
  GameType,
  GuessMyAnswerAnswer,
  GuessMyAnswerQuestion,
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

    if (session.gameType === "tic_tac_toe") {
      return { gameType: session.gameType, session };
    }
    if (session.gameType === "dots_and_boxes") {
      return { gameType: session.gameType, session };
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
    }
  } catch (error) {
    throw toGameActionError(error);
  }
}

export type StartGameInput =
  | { gameType: "this_or_that"; questions: ThisOrThatQuestion[] }
  | { gameType: "guess_my_answer"; questions: GuessMyAnswerQuestion[] }
  | { gameType: "tic_tac_toe" | "dots_and_boxes" };

export async function startGameSession(input: StartGameInput): Promise<StartGameResult> {
  try {
    const content: Json = "questions" in input ? { questions: input.questions } : {};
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

export type SubmitGameAnswerInput = { sessionId: string; answer: ThisOrThatAnswer | GuessMyAnswerAnswer };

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

export type GameMove = { cell: number } | { edge: DotsEdgeKind; index: number };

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

export async function startDoodleRound({ word, strokes }: { word: string; strokes: DoodleStroke[] }): Promise<string> {
  try {
    const { data, error } = await supabase.rpc("start_doodle_round", {
      p_word: doodleWordSchema.parse(word),
      p_strokes: strokes,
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

export function isTurnBasedGame(gameType: GameType): gameType is "tic_tac_toe" | "dots_and_boxes" {
  return gameType === "tic_tac_toe" || gameType === "dots_and_boxes";
}
