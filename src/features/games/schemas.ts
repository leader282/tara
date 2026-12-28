import { z } from "zod";

import { GAME_SESSION_STATUSES, GAME_SESSION_TYPES } from "@/features/games/constants";

export const gameIdSchema = z.string().uuid("A valid game id is required.");
export const gameTypeSchema = z.enum(GAME_SESSION_TYPES);
export const gameStatusSchema = z.enum(GAME_SESSION_STATUSES);

const playerPairSchema = z.tuple([z.string().uuid(), z.string().uuid()]);
const scoresSchema = z.tuple([z.number().int(), z.number().int()]);

export const thisOrThatQuestionSchema = z.object({
  id: z.string().min(1),
  a: z.string().min(1),
  b: z.string().min(1),
  a_emoji: z.string().optional(),
  b_emoji: z.string().optional(),
});

export const guessMyAnswerQuestionSchema = z.object({
  id: z.string().min(1),
  prompt: z.string().min(1),
  options: z.array(z.string().min(1)).min(2),
});

export const thisOrThatStateSchema = z.object({
  questions: z.array(thisOrThatQuestionSchema).min(1),
  result: z.object({ matches: z.number().int(), total: z.number().int() }).optional(),
});

export const guessMyAnswerStateSchema = z.object({
  questions: z.array(guessMyAnswerQuestionSchema).min(1),
  result: z
    .object({ correct: z.record(z.string(), z.number().int()), total: z.number().int() })
    .optional(),
});

export const ticTacToeStateSchema = z.object({
  players: playerPairSchema,
  board: z.array(z.number().int()).length(9),
  winning_line: z.array(z.number().int()).optional(),
  last_move: z.object({ cell: z.number().int(), player: z.number().int() }).optional(),
});

export const dotsAndBoxesStateSchema = z.object({
  players: playerPairSchema,
  rows: z.number().int().min(1),
  cols: z.number().int().min(1),
  h: z.array(z.number().int()),
  v: z.array(z.number().int()),
  boxes: z.array(z.number().int()),
  scores: scoresSchema,
  last_move: z
    .object({
      edge: z.enum(["h", "v"]),
      index: z.number().int(),
      player: z.number().int(),
      boxes: z.number().int(),
    })
    .optional(),
});

export const doodleStrokeSchema = z.object({
  c: z.string(),
  w: z.number(),
  p: z.array(z.number()),
});

export const doodleStateSchema = z.object({
  strokes: z.array(doodleStrokeSchema),
  word_pattern: z.string(),
  guesses: z.array(z.object({ text: z.string(), correct: z.boolean() })).default([]),
  max_guesses: z.number().int().default(3),
  choices: z.array(z.string()).optional(),
  draw_seconds: z.number().int().optional(),
  guess_seconds: z.number().int().optional(),
  guess_deadline: z.string().optional(),
  result: z.object({ guessed: z.boolean(), word: z.string(), timed_out: z.boolean().optional() }).optional(),
});

const promptQuestionSchema = z.object({ id: z.string().min(1), prompt: z.string().min(1) });
const sentenceRatingSchema = z.union([z.literal(0), z.literal(1), z.literal(2)]);

export const heartToHeartStateSchema = z.object({
  level: z.enum(["light", "deep", "spicy"]),
  questions: z.array(promptQuestionSchema).min(1),
  result: z.object({ total: z.number().int() }).optional(),
});

export const finishSentenceStateSchema = z.object({
  questions: z.array(promptQuestionSchema).min(1),
  ratings: z.record(z.string(), z.array(sentenceRatingSchema)).default({}),
  result: z.object({ total: z.number().int() }).optional(),
});

export const connectFourStateSchema = z.object({
  players: playerPairSchema,
  rows: z.number().int().min(1),
  cols: z.number().int().min(1),
  board: z.array(z.number().int()),
  winning_line: z.array(z.number().int()).optional(),
  last_move: z.object({ cell: z.number().int(), col: z.number().int(), player: z.number().int() }).optional(),
});

export const memoryMatchStateSchema = z.object({
  players: playerPairSchema,
  cards: z.array(z.string().nullable()),
  matched: z.array(z.number().int()),
  scores: scoresSchema,
  face_up: z.object({ card: z.number().int(), symbol: z.string() }).optional(),
  last_turn: z
    .object({
      cards: z.tuple([z.number().int(), z.number().int()]),
      symbols: z.tuple([z.string(), z.string()]),
      matched: z.boolean(),
      player: z.number().int(),
    })
    .optional(),
});

export const twoTruthsStateSchema = z.object({
  statements: z.tuple([z.string(), z.string(), z.string()]),
  guess: z.number().int().optional(),
  result: z.object({ guessed: z.boolean(), lie: z.number().int() }).optional(),
});

export const petalsStateSchema = z.object({
  pattern: z.string(),
  hint: z.string().optional(),
  letters: z.array(z.string()).default([]),
  misses: z.number().int().default(0),
  max_misses: z.number().int().default(6),
  attempts: z.array(z.string()).default([]),
  result: z.object({ guessed: z.boolean(), word: z.string() }).optional(),
});

export const gameSessionRowSchema = z.object({
  id: z.string().uuid(),
  couple_id: z.string().uuid(),
  game_type: gameTypeSchema,
  status: gameStatusSchema,
  created_by: z.string().uuid().nullable(),
  current_turn_user_id: z.string().uuid().nullable(),
  winner_user_id: z.string().uuid().nullable(),
  submitted_user_ids: z.array(z.string().uuid()),
  state: z.unknown(),
  move_count: z.number().int(),
  last_move_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
});

export const gameSessionSummaryRowSchema = z.object({
  id: z.string().uuid(),
  game_type: gameTypeSchema,
  status: gameStatusSchema,
  created_by: z.string().uuid().nullable(),
  current_turn_user_id: z.string().uuid().nullable(),
  winner_user_id: z.string().uuid().nullable(),
  submitted_user_ids: z.array(z.string().uuid()),
  move_count: z.number().int(),
  finished_at: z.string().nullable(),
  created_at: z.string().min(1),
  updated_at: z.string().min(1),
  result: z.record(z.string(), z.unknown()).nullable(),
  scores: scoresSchema.nullable(),
  players: playerPairSchema.nullable(),
  questions: z.array(z.object({ id: z.string() })).nullable(),
});

export const gameAnswerRowSchema = z.object({
  user_id: z.string().uuid(),
  answer: z.unknown(),
});

export const thisOrThatAnswerSchema = z.object({ picks: z.array(z.enum(["a", "b"])) });
export const guessMyAnswerAnswerSchema = z.object({
  mine: z.array(z.number().int()),
  guesses: z.array(z.number().int()),
});
export const doodleAnswerSchema = z.object({ word: z.string() });
export const heartToHeartAnswerSchema = z.object({ answers: z.array(z.string()) });
export const finishSentenceAnswerSchema = z.object({ mine: z.array(z.string()), guesses: z.array(z.string()) });
export const twoTruthsAnswerSchema = z.object({ lie: z.number().int() });
export const petalsAnswerSchema = z.object({ word: z.string() });

export const secretGuessResultRowSchema = z.object({
  game_session_id: z.string().uuid(),
  status: gameStatusSchema,
  is_correct: z.boolean(),
});

export const startGameResultRowSchema = z.object({
  game_session_id: z.string().uuid(),
  created: z.boolean(),
});

export const tapTogetherInviteOutcomeSchema = z.enum(["sent", "muted", "quiet_hours", "already_invited"]);

export const doodleWordSchema = z
  .string()
  .trim()
  .min(2, "Pick a word to draw.")
  .max(32, "Pick a word to draw.");

export const doodleGuessSchema = z
  .string()
  .trim()
  .min(1, "Type a guess first.")
  .max(40, "Keep your guess short.");
