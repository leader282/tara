import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

import { ThisOrThatGame } from "@/features/games/components/ThisOrThatGame";
import { TicTacToeGame } from "@/features/games/components/TicTacToeGame";
import {
  DOODLE_WORDS,
  DOODLE_WORDS_BY_DIFFICULTY,
  doodleDifficultyOf,
  GUESS_MY_ANSWER_DECK,
  pickDoodleWords,
  pickGuessMyAnswerRound,
  pickRoundQuestions,
  QUICK_PICK_DECK,
} from "@/features/games/content";
import {
  describeGameOutcome,
  doodlePathLength,
  doodlePointsToPath,
  getDotsEdgeEndpoints,
  getSessionTurnStatus,
  summarizeGuessMyAnswer,
  summarizeThisOrThat,
} from "@/features/games/logic";
import type { GameSessionSummary, ThisOrThatSession, TicTacToeSession } from "@/features/games/types";

const mockPlayGameMove = jest.fn<(input: unknown) => Promise<void>>();
const mockSubmitGameAnswer = jest.fn<(input: unknown) => Promise<"active" | "finished">>();

jest.mock("@/features/games/api/gamesApi", () => ({
  playGameMove: (input: unknown) => mockPlayGameMove(input),
  submitGameAnswer: (input: unknown) => mockSubmitGameAnswer(input),
}));

const ME = "11111111-1111-4111-8111-111111111111";
const PARTNER = "22222222-2222-4222-8222-222222222222";
const SESSION_ID = "33333333-3333-4333-8333-333333333333";
const COUPLE_ID = "44444444-4444-4444-8444-444444444444";

const THIS_OR_THAT_QUESTIONS = [
  { id: "tt-sunrise", a: "Sunrise", a_emoji: "🌅", b: "Sunset", b_emoji: "🌇" },
  { id: "tt-coffee", a: "Coffee", a_emoji: "☕", b: "Tea", b_emoji: "🍵" },
  { id: "tt-beach", a: "Beach", a_emoji: "🏖️", b: "Mountains", b_emoji: "🏔️" },
];

const baseSession = {
  id: SESSION_ID,
  coupleId: COUPLE_ID,
  status: "active" as const,
  createdBy: ME,
  currentTurnUserId: ME,
  winnerUserId: null,
  submittedUserIds: [],
  moveCount: 0,
  lastMoveAt: null,
  finishedAt: null,
  createdAt: "2026-11-22T10:00:00.000Z",
  updatedAt: "2026-11-22T10:00:00.000Z",
};

const summary = (overrides: Partial<GameSessionSummary>): GameSessionSummary => ({
  id: SESSION_ID,
  gameType: "this_or_that",
  status: "active",
  createdBy: ME,
  currentTurnUserId: null,
  winnerUserId: null,
  submittedUserIds: [],
  moveCount: 0,
  finishedAt: null,
  createdAt: "2026-11-22T10:00:00.000Z",
  updatedAt: "2026-11-22T10:00:00.000Z",
  result: null,
  scores: null,
  players: null,
  questionIds: [],
  ...overrides,
});

function renderWithQueries(element: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{element}</QueryClientProvider>);
}

describe("game logic", () => {
  it("counts This or That matches", () => {
    const rows = summarizeThisOrThat(
      THIS_OR_THAT_QUESTIONS,
      { picks: ["a", "b", "a"] },
      { picks: ["a", "a", "a"] }
    );

    expect(rows.map((row) => row.matched)).toEqual([true, false, true]);
  });

  it("tells who knew whom in Guess my answer", () => {
    const [first] = summarizeGuessMyAnswer(
      GUESS_MY_ANSWER_DECK.slice(0, 1),
      { mine: [0], guesses: [2] },
      { mine: [2], guesses: [1] }
    );

    expect(first).toMatchObject({ iKnew: true, theyKnew: false });
  });

  it("knows whose turn it is in every game", () => {
    expect(getSessionTurnStatus(summary({ submittedUserIds: [ME] }), ME)).toBe("their_turn");
    expect(getSessionTurnStatus(summary({ submittedUserIds: [PARTNER] }), ME)).toBe("your_turn");
    expect(getSessionTurnStatus(summary({ gameType: "doodle_guess", createdBy: PARTNER }), ME)).toBe("your_turn");
    expect(getSessionTurnStatus(summary({ gameType: "tic_tac_toe", currentTurnUserId: PARTNER }), ME)).toBe(
      "their_turn"
    );
    expect(getSessionTurnStatus(summary({ status: "finished" }), ME)).toBe("new");
  });

  it("describes how a round ended from this partner's side", () => {
    expect(describeGameOutcome(summary({ status: "finished", result: { matches: 4, total: 5 } }), ME, "Kavya")).toBe(
      "Matched on 4 of 5"
    );
    expect(
      describeGameOutcome(
        summary({
          gameType: "dots_and_boxes",
          status: "finished",
          winnerUserId: PARTNER,
          scores: [7, 9],
          players: [ME, PARTNER],
        }),
        ME,
        "Kavya"
      )
    ).toBe("Kavya won · 7–9");
    expect(
      describeGameOutcome(
        summary({ gameType: "doodle_guess", status: "finished", result: { guessed: true, word: "cat" } }),
        ME,
        "Kavya"
      )
    ).toBe('Guessed "cat"');
    expect(describeGameOutcome(summary({ status: "cancelled" }), ME, "Kavya")).toBe("Ended early");
  });

  it("finds both ends of a dots and boxes line", () => {
    expect(getDotsEdgeEndpoints("h", 5, 4)).toEqual({ row: 1, col: 1, toRow: 1, toCol: 2 });
    expect(getDotsEdgeEndpoints("v", 6, 4)).toEqual({ row: 1, col: 1, toRow: 2, toCol: 1 });
  });

  it("turns doodle points into paths, including single taps", () => {
    expect(doodlePointsToPath([10, 20])).toBe("M10 20 L10 20");
    expect(doodlePointsToPath([0, 0, 30, 40, 30, 50])).toBe("M0 0 L30 40 L30 50");
    expect(doodlePathLength([0, 0, 30, 40, 30, 50])).toBe(60);
  });
});

describe("game content", () => {
  it("fits within what the server accepts", () => {
    const deck = [...QUICK_PICK_DECK, ...GUESS_MY_ANSWER_DECK];
    const ids = deck.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(QUICK_PICK_DECK.length).toBeGreaterThanOrEqual(150);
    expect(GUESS_MY_ANSWER_DECK.length).toBeGreaterThanOrEqual(150);

    for (const question of deck) {
      expect(question.id.length).toBeLessThanOrEqual(40);
      expect(question.prompt.length).toBeLessThanOrEqual(140);
      expect(question.options.length).toBeGreaterThanOrEqual(2);
      expect(question.options.length).toBeLessThanOrEqual(4);
      expect(new Set(question.options).size).toBe(question.options.length);
      question.options.forEach((option) => expect(option.length).toBeLessThanOrEqual(60));
    }

    for (const word of DOODLE_WORDS) {
      expect(word).toMatch(/^[a-z][a-z '-]{1,31}$/);
    }
    expect(new Set(DOODLE_WORDS).size).toBe(DOODLE_WORDS.length);
    expect(DOODLE_WORDS.length).toBeGreaterThanOrEqual(350);
  });

  it("prefers questions that weren't in recent rounds", () => {
    const recent = new Set(QUICK_PICK_DECK.slice(0, QUICK_PICK_DECK.length - 5).map((question) => question.id));
    const picked = pickRoundQuestions(QUICK_PICK_DECK, 5, recent);

    expect(picked).toHaveLength(5);
    picked.forEach((question) => expect(recent.has(question.id)).toBe(false));
  });

  it("opens a Guess my answer round with two quick picks, then fuller questions", () => {
    const round = pickGuessMyAnswerRound();

    expect(round).toHaveLength(5);
    expect(round.slice(0, 2).every((question) => question.options.length === 2)).toBe(true);
    expect(round.slice(2).every((question) => GUESS_MY_ANSWER_DECK.includes(question))).toBe(true);
  });

  it("offers one doodle word per difficulty, easiest first", () => {
    const words = pickDoodleWords();

    expect(words.map((word) => doodleDifficultyOf(word))).toEqual(["easy", "medium", "hard"]);
    const shuffledAgain = pickDoodleWords(words);
    shuffledAgain.forEach((word) => expect(words).not.toContain(word));
    expect(DOODLE_WORDS_BY_DIFFICULTY.hard.length).toBeGreaterThan(0);
  });
});

describe("TicTacToeGame", () => {
  beforeEach(() => {
    mockPlayGameMove.mockReset();
    mockPlayGameMove.mockResolvedValue(undefined);
  });

  const session = (overrides: Partial<TicTacToeSession> = {}): TicTacToeSession => ({
    ...baseSession,
    gameType: "tic_tac_toe",
    state: { players: [ME, PARTNER], board: [0, -1, -1, -1, 1, -1, -1, -1, -1] },
    ...overrides,
  });

  it("plays a move on an empty spot on your turn", async () => {
    renderWithQueries(
      <TicTacToeGame isStartingAgain={false} onRematch={jest.fn()} partnerName="Kavya" session={session()} userId={ME} />
    );

    expect(screen.getByText("Your turn")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId("ttt-cell-8"));
    });

    expect(mockPlayGameMove).toHaveBeenCalledWith({ sessionId: SESSION_ID, move: { cell: 8 } });
  });

  it("waits while it's the partner's turn", () => {
    renderWithQueries(
      <TicTacToeGame
        isStartingAgain={false}
        onRematch={jest.fn()}
        partnerName="Kavya"
        session={session({ currentTurnUserId: PARTNER })}
        userId={ME}
      />
    );

    fireEvent.press(screen.getByTestId("ttt-cell-8"));
    expect(screen.getByText("Kavya's turn, whenever they're ready")).toBeTruthy();
    expect(mockPlayGameMove).not.toHaveBeenCalled();
  });
});

describe("ThisOrThatGame", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockSubmitGameAnswer.mockReset();
    mockSubmitGameAnswer.mockResolvedValue("active");
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const session = (overrides: Partial<ThisOrThatSession> = {}): ThisOrThatSession => ({
    ...baseSession,
    currentTurnUserId: null,
    gameType: "this_or_that",
    state: { questions: THIS_OR_THAT_QUESTIONS },
    ...overrides,
  });

  it("picks one side of each question, then sends the picks", async () => {
    renderWithQueries(
      <ThisOrThatGame
        answers={{ mine: null, partner: null }}
        isStartingAgain={false}
        onPlayAgain={jest.fn()}
        partnerName="Kavya"
        session={session()}
        userId={ME}
      />
    );

    for (const side of ["a", "b", "a"]) {
      fireEvent.press(screen.getByTestId(`this-or-that-${side}`));
      act(() => {
        jest.advanceTimersByTime(400);
      });
    }

    expect(screen.getByText("Your picks")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId("this-or-that-send"));
    });

    expect(mockSubmitGameAnswer).toHaveBeenCalledWith({ sessionId: SESSION_ID, answer: { picks: ["a", "b", "a"] } });
  });

  it("waits for the partner once your picks are in", () => {
    renderWithQueries(
      <ThisOrThatGame
        answers={{ mine: { picks: ["a", "a", "a"] }, partner: null }}
        isStartingAgain={false}
        onPlayAgain={jest.fn()}
        partnerName="Kavya"
        session={session({ submittedUserIds: [ME] })}
        userId={ME}
      />
    );

    expect(screen.getByText("Your picks are in")).toBeTruthy();
  });
});
