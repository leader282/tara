import {
  PROMPTS_PER_ROUND,
  QUESTIONS_PER_ROUND,
  QUICK_PICKS_PER_ROUND,
} from "@/features/games/constants";
import { DOODLE_DIFFICULTIES, DOODLE_WORDS_BY_DIFFICULTY, doodleDifficultyOf } from "@/features/games/content/doodleWords";
import { FINISH_SENTENCE_DECK } from "@/features/games/content/finishSentence";
import { GUESS_MY_ANSWER_DECK } from "@/features/games/content/guessQuestions";
import { HEART_TO_HEART_DECKS } from "@/features/games/content/heartToHeart";
import { PETALS_SUGGESTIONS, type PetalsSuggestion } from "@/features/games/content/petalsWords";
import { QUICK_PICK_DECK } from "@/features/games/content/quickPicks";
import type { GuessMyAnswerQuestion, HeartToHeartLevel, PromptQuestion } from "@/features/games/types";

export { DOODLE_WORDS, DOODLE_WORDS_BY_DIFFICULTY, doodleDifficultyOf } from "@/features/games/content/doodleWords";
export type { DoodleDifficulty } from "@/features/games/content/doodleWords";
export { FINISH_SENTENCE_DECK } from "@/features/games/content/finishSentence";
export { GUESS_MY_ANSWER_DECK } from "@/features/games/content/guessQuestions";
export { HEART_TO_HEART_DECKS, HEART_TO_HEART_LEVELS } from "@/features/games/content/heartToHeart";
export { PETALS_HINTS, PETALS_SUGGESTIONS } from "@/features/games/content/petalsWords";
export type { PetalsSuggestion } from "@/features/games/content/petalsWords";
export { QUICK_PICK_DECK } from "@/features/games/content/quickPicks";
export { TWO_TRUTHS_IDEAS } from "@/features/games/content/twoTruths";

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

/** Picks fresh questions first, so recent rounds don't repeat until the deck runs low. */
export function pickRoundQuestions<T extends { id: string }>(
  deck: readonly T[],
  count: number,
  recentlyUsedIds: ReadonlySet<string> = new Set()
): T[] {
  const fresh = shuffled(deck.filter((question) => !recentlyUsedIds.has(question.id)));
  const used = shuffled(deck.filter((question) => recentlyUsedIds.has(question.id)));
  return [...fresh, ...used].slice(0, count);
}

/** A Guess my answer round: a couple of quick two-way picks to warm up, then fuller questions. */
export function pickGuessMyAnswerRound(recentlyUsedIds: ReadonlySet<string> = new Set()): GuessMyAnswerQuestion[] {
  return [
    ...pickRoundQuestions(QUICK_PICK_DECK, QUICK_PICKS_PER_ROUND, recentlyUsedIds),
    ...pickRoundQuestions(GUESS_MY_ANSWER_DECK, QUESTIONS_PER_ROUND - QUICK_PICKS_PER_ROUND, recentlyUsedIds),
  ];
}

export function pickHeartToHeartRound(
  level: HeartToHeartLevel,
  recentlyUsedIds: ReadonlySet<string> = new Set()
): PromptQuestion[] {
  return pickRoundQuestions(HEART_TO_HEART_DECKS[level], PROMPTS_PER_ROUND, recentlyUsedIds);
}

export function pickFinishSentenceRound(recentlyUsedIds: ReadonlySet<string> = new Set()): PromptQuestion[] {
  return pickRoundQuestions(FINISH_SENTENCE_DECK, PROMPTS_PER_ROUND, recentlyUsedIds);
}

export function pickPetalsSuggestions(count: number, exclude: readonly string[] = []): PetalsSuggestion[] {
  const excluded = new Set(exclude);
  return shuffled(PETALS_SUGGESTIONS.filter((suggestion) => !excluded.has(suggestion.word))).slice(0, count);
}

/** One word per difficulty, easiest first. */
export function pickDoodleWords(exclude: readonly string[] = []): string[] {
  const excluded = new Set(exclude);
  return DOODLE_DIFFICULTIES.map((difficulty) => {
    const pool = DOODLE_WORDS_BY_DIFFICULTY[difficulty];
    const fresh = pool.filter((word) => !excluded.has(word));
    return shuffled(fresh.length > 0 ? fresh : pool)[0];
  });
}

/** Three other words of the same difficulty, for pick-from-four guessing. */
export function pickDoodleDecoys(word: string, count = 3): string[] {
  const difficulty = doodleDifficultyOf(word) ?? "easy";
  const pool = DOODLE_WORDS_BY_DIFFICULTY[difficulty].filter((candidate) => candidate !== word);
  return shuffled(pool).slice(0, count);
}
