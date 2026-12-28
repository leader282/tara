import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";

import { ConnectFourGame } from "@/features/games/components/ConnectFourGame";
import { DoodleGame, DoodleGuessForm } from "@/features/games/components/DoodleGame";
import { FinishSentenceGame } from "@/features/games/components/FinishSentenceGame";
import { HeartToHeartGame } from "@/features/games/components/HeartToHeartGame";
import { MemoryMatchGame } from "@/features/games/components/MemoryMatchGame";
import { PetalsGame } from "@/features/games/components/PetalsGame";
import { TwoTruthsGame } from "@/features/games/components/TwoTruthsGame";
import { PROMPTS_PER_ROUND } from "@/features/games/constants";
import {
  doodleDifficultyOf,
  FINISH_SENTENCE_DECK,
  HEART_TO_HEART_DECKS,
  HEART_TO_HEART_LEVELS,
  PETALS_SUGGESTIONS,
  pickFinishSentenceRound,
  pickDoodleDecoys,
  pickHeartToHeartRound,
  pickPetalsSuggestions,
  TWO_TRUTHS_IDEAS,
} from "@/features/games/content";
import {
  describeGameOutcome,
  getConnectFourDropCell,
  getSessionTurnStatus,
  isValidPetalsWord,
  normalizePetalsWord,
  petalsRemaining,
  scoreSentenceGuesses,
} from "@/features/games/logic";
import type {
  ConnectFourSession,
  DoodleSession,
  FinishSentenceSession,
  GameSessionSummary,
  HeartToHeartSession,
  MemoryMatchSession,
  PetalsSession,
  TwoTruthsSession,
} from "@/features/games/types";

const mockPlayGameMove = jest.fn<(input: unknown) => Promise<void>>();
const mockSubmitGameAnswer = jest.fn<(input: unknown) => Promise<"active" | "finished">>();
const mockSubmitSecretGuess = jest.fn<(input: unknown) => Promise<{ isCorrect: boolean; finished: boolean }>>();
const mockRateFinishSentence = jest.fn<(input: unknown) => Promise<void>>();
const mockSubmitDoodleGuess = jest.fn<(input: unknown) => Promise<{ isCorrect: boolean; guessesLeft: number; finished: boolean }>>();
const mockOpenDoodleRound = jest.fn<(sessionId: string) => Promise<string | null>>();
const mockExpireDoodleRound = jest.fn<(sessionId: string) => Promise<string>>();

jest.mock("@/features/games/api/gamesApi", () => ({
  playGameMove: (input: unknown) => mockPlayGameMove(input),
  submitGameAnswer: (input: unknown) => mockSubmitGameAnswer(input),
  submitSecretGuess: (input: unknown) => mockSubmitSecretGuess(input),
  rateFinishSentence: (input: unknown) => mockRateFinishSentence(input),
  submitDoodleGuess: (input: unknown) => mockSubmitDoodleGuess(input),
  openDoodleRound: (sessionId: string) => mockOpenDoodleRound(sessionId),
  expireDoodleRound: (sessionId: string) => mockExpireDoodleRound(sessionId),
}));

const ME = "11111111-1111-4111-8111-111111111111";
const PARTNER = "22222222-2222-4222-8222-222222222222";
const SESSION_ID = "33333333-3333-4333-8333-333333333333";
const COUPLE_ID = "44444444-4444-4444-8444-444444444444";

const PROMPTS = [
  { id: "p-1", prompt: "The best part of my day is" },
  { id: "p-2", prompt: "I feel most like myself when" },
  { id: "p-3", prompt: "Right now I'm craving" },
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
  createdAt: "2026-12-05T10:00:00.000Z",
  updatedAt: "2026-12-05T10:00:00.000Z",
};

const summary = (overrides: Partial<GameSessionSummary>): GameSessionSummary => ({
  id: SESSION_ID,
  gameType: "connect_four",
  status: "active",
  createdBy: ME,
  currentTurnUserId: null,
  winnerUserId: null,
  submittedUserIds: [],
  moveCount: 0,
  finishedAt: null,
  createdAt: "2026-12-05T10:00:00.000Z",
  updatedAt: "2026-12-05T10:00:00.000Z",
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

beforeEach(() => {
  mockPlayGameMove.mockReset().mockResolvedValue(undefined);
  mockSubmitGameAnswer.mockReset().mockResolvedValue("active");
  mockSubmitSecretGuess.mockReset().mockResolvedValue({ isCorrect: true, finished: false });
  mockRateFinishSentence.mockReset().mockResolvedValue(undefined);
  mockSubmitDoodleGuess.mockReset().mockResolvedValue({ isCorrect: true, guessesLeft: 0, finished: true });
  mockOpenDoodleRound.mockReset().mockResolvedValue("2026-12-05T10:01:00.000Z");
  mockExpireDoodleRound.mockReset().mockResolvedValue("finished");
});

describe("new game logic", () => {
  it("drops a Connect Four piece to the lowest open row", () => {
    const board = Array.from({ length: 42 }, () => -1);
    expect(getConnectFourDropCell(board, 7, 3)).toBe(38);

    board[38] = 0;
    expect(getConnectFourDropCell(board, 7, 3)).toBe(31);

    for (let row = 0; row < 6; row += 1) {
      board[row * 7 + 3] = 1;
    }
    expect(getConnectFourDropCell(board, 7, 3)).toBeNull();
  });

  it("checks Petals words the same way the server does", () => {
    expect(normalizePetalsWord("  Ice   Cream ")).toBe("ice cream");
    expect(isValidPetalsWord("ice cream")).toBe(true);
    expect(isValidPetalsWord("rock 'n' roll")).toBe(true);
    expect(isValidPetalsWord("a")).toBe(false);
    expect(isValidPetalsWord("route66")).toBe(false);
    expect(isValidPetalsWord("-cat")).toBe(false);
    expect(petalsRemaining({ misses: 4, max_misses: 6 })).toBe(2);
    expect(petalsRemaining({ misses: 7, max_misses: 6 })).toBe(0);
  });

  it("adds up sentence ratings once they exist", () => {
    expect(scoreSentenceGuesses(undefined)).toBeNull();
    expect(scoreSentenceGuesses([2, 1, 0])).toBe(3);
  });

  it("knows whose turn it is in the new games", () => {
    expect(getSessionTurnStatus(summary({ currentTurnUserId: ME }), ME)).toBe("your_turn");
    expect(getSessionTurnStatus(summary({ gameType: "memory_match", currentTurnUserId: PARTNER }), ME)).toBe("their_turn");
    expect(getSessionTurnStatus(summary({ gameType: "petals", createdBy: PARTNER }), ME)).toBe("your_turn");
    expect(getSessionTurnStatus(summary({ gameType: "two_truths", createdBy: ME }), ME)).toBe("their_turn");
    expect(getSessionTurnStatus(summary({ gameType: "heart_to_heart", submittedUserIds: [PARTNER] }), ME)).toBe("your_turn");
    expect(getSessionTurnStatus(summary({ gameType: "finish_sentence", submittedUserIds: [ME] }), ME)).toBe("their_turn");
  });

  it("describes how the new games ended", () => {
    const finished = { status: "finished" as const };
    expect(describeGameOutcome(summary({ ...finished, winnerUserId: ME }), ME, "Kavya")).toBe("You won");
    expect(
      describeGameOutcome(
        summary({ ...finished, gameType: "memory_match", winnerUserId: PARTNER, scores: [3, 5], players: [ME, PARTNER] }),
        ME,
        "Kavya"
      )
    ).toBe("Kavya won · 3–5");
    expect(
      describeGameOutcome(summary({ ...finished, gameType: "petals", result: { guessed: true, word: "paris" } }), ME, "Kavya")
    ).toBe('Saved the flower: "paris"');
    expect(describeGameOutcome(summary({ ...finished, gameType: "two_truths", result: { guessed: false, lie: 1 } }), ME, "Kavya")).toBe(
      "The lie slipped past"
    );
    expect(describeGameOutcome(summary({ ...finished, gameType: "heart_to_heart", result: { total: 3 } }), ME, "Kavya")).toBe(
      "Answered 3 questions together"
    );
  });
});

describe("new game content", () => {
  it("fits within what the server accepts", () => {
    const prompts = [...Object.values(HEART_TO_HEART_DECKS).flat(), ...FINISH_SENTENCE_DECK];
    const ids = prompts.map((prompt) => prompt.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const prompt of prompts) {
      expect(prompt.id.length).toBeLessThanOrEqual(40);
      expect(prompt.prompt.length).toBeLessThanOrEqual(160);
    }

    for (const level of HEART_TO_HEART_LEVELS) {
      expect(HEART_TO_HEART_DECKS[level.level].length).toBeGreaterThanOrEqual(30);
    }
    expect(FINISH_SENTENCE_DECK.length).toBeGreaterThanOrEqual(80);
    expect(TWO_TRUTHS_IDEAS.length).toBeGreaterThan(5);

    for (const suggestion of PETALS_SUGGESTIONS) {
      expect(isValidPetalsWord(suggestion.word)).toBe(true);
      expect(normalizePetalsWord(suggestion.word)).toBe(suggestion.word);
    }
  });

  it("picks rounds from the right deck and skips recent prompts", () => {
    const spicy = pickHeartToHeartRound("spicy");
    expect(spicy).toHaveLength(PROMPTS_PER_ROUND);
    spicy.forEach((prompt) => expect(HEART_TO_HEART_DECKS.spicy).toContainEqual(prompt));

    const recent = new Set(FINISH_SENTENCE_DECK.slice(0, FINISH_SENTENCE_DECK.length - PROMPTS_PER_ROUND).map((p) => p.id));
    pickFinishSentenceRound(recent).forEach((prompt) => expect(recent.has(prompt.id)).toBe(false));

    const first = pickPetalsSuggestions(4);
    pickPetalsSuggestions(4, first.map((item) => item.word)).forEach((item) =>
      expect(first.map((existing) => existing.word)).not.toContain(item.word)
    );
  });
});

describe("ConnectFourGame", () => {
  const session = (overrides: Partial<ConnectFourSession> = {}): ConnectFourSession => ({
    ...baseSession,
    gameType: "connect_four",
    state: { players: [ME, PARTNER], rows: 6, cols: 7, board: Array.from({ length: 42 }, () => -1) },
    ...overrides,
  });

  it("drops a piece into the column you tap", async () => {
    renderWithQueries(
      <ConnectFourGame isStartingAgain={false} onRematch={jest.fn()} partnerName="Kavya" session={session()} userId={ME} />
    );

    await act(async () => {
      fireEvent.press(screen.getByTestId("c4-col-2"));
    });

    expect(mockPlayGameMove).toHaveBeenCalledWith({ sessionId: SESSION_ID, move: { col: 2 } });
  });

  it("waits while it's the partner's turn", () => {
    renderWithQueries(
      <ConnectFourGame
        isStartingAgain={false}
        onRematch={jest.fn()}
        partnerName="Kavya"
        session={session({ currentTurnUserId: PARTNER })}
        userId={ME}
      />
    );

    fireEvent.press(screen.getByTestId("c4-col-2"));
    expect(mockPlayGameMove).not.toHaveBeenCalled();
  });
});

describe("MemoryMatchGame", () => {
  const session = (overrides: Partial<MemoryMatchSession> = {}): MemoryMatchSession => ({
    ...baseSession,
    gameType: "memory_match",
    state: {
      players: [ME, PARTNER],
      cards: Array.from({ length: 16 }, () => null),
      matched: Array.from({ length: 16 }, () => -1),
      scores: [0, 0],
    },
    ...overrides,
  });

  it("flips a face-down card on your turn", async () => {
    renderWithQueries(
      <MemoryMatchGame isStartingAgain={false} onRematch={jest.fn()} partnerName="Kavya" session={session()} userId={ME} />
    );

    expect(screen.getByText("Flip a card.")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByTestId("memory-card-5"));
    });

    expect(mockPlayGameMove).toHaveBeenCalledWith({ sessionId: SESSION_ID, move: { card: 5 } });
  });

  it("shows the first flipped card and asks for its match", () => {
    renderWithQueries(
      <MemoryMatchGame
        isStartingAgain={false}
        onRematch={jest.fn()}
        partnerName="Kavya"
        session={session({ moveCount: 1, state: { ...session().state, face_up: { card: 3, symbol: "🦊" } } })}
        userId={ME}
      />
    );

    expect(screen.getByText("Now find its match.")).toBeTruthy();
    expect(screen.getByLabelText("Card 4, 🦊")).toBeTruthy();
  });
});

describe("TwoTruthsGame", () => {
  const session = (overrides: Partial<TwoTruthsSession> = {}): TwoTruthsSession => ({
    ...baseSession,
    createdBy: PARTNER,
    currentTurnUserId: null,
    gameType: "two_truths",
    state: { statements: ["I can juggle", "I've met a llama", "I hate cheese"] },
    ...overrides,
  });

  it("sends the statement you think is the lie", async () => {
    renderWithQueries(
      <TwoTruthsGame answers={{ mine: null, partner: null }} onPlayAgain={jest.fn()} partnerName="Kavya" session={session()} userId={ME} />
    );

    fireEvent.press(screen.getByTestId("truths-pick-2"));
    await act(async () => {
      fireEvent.press(screen.getByTestId("truths-guess"));
    });

    expect(mockSubmitSecretGuess).toHaveBeenCalledWith({ sessionId: SESSION_ID, guess: { index: 2 } });
  });

  it("lets the author wait without guessing their own round", () => {
    renderWithQueries(
      <TwoTruthsGame
        answers={{ mine: { lie: 1 }, partner: null }}
        onPlayAgain={jest.fn()}
        partnerName="Kavya"
        session={session({ createdBy: ME })}
        userId={ME}
      />
    );

    expect(screen.getByText("Your three are sent")).toBeTruthy();
    expect(screen.getByText("Your lie")).toBeTruthy();
    expect(screen.queryByTestId("truths-guess")).toBeNull();
  });
});

describe("PetalsGame", () => {
  const session = (overrides: Partial<PetalsSession> = {}): PetalsSession => ({
    ...baseSession,
    createdBy: PARTNER,
    currentTurnUserId: null,
    gameType: "petals",
    state: { pattern: "_a___", hint: "Places", letters: ["a"], misses: 1, max_misses: 6, attempts: [] },
    ...overrides,
  });

  it("guesses a letter and won't resend one already tried", async () => {
    renderWithQueries(
      <PetalsGame answers={{ mine: null, partner: null }} onPlayAgain={jest.fn()} partnerName="Kavya" session={session()} userId={ME} />
    );

    expect(screen.getByLabelText("5 of 6 petals left")).toBeTruthy();
    fireEvent.press(screen.getByTestId("petals-key-a"));
    expect(mockSubmitSecretGuess).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.press(screen.getByTestId("petals-key-r"));
    });
    expect(mockSubmitSecretGuess).toHaveBeenCalledWith({ sessionId: SESSION_ID, guess: { letter: "r" } });
  });

  it("solves the whole word", async () => {
    renderWithQueries(
      <PetalsGame answers={{ mine: null, partner: null }} onPlayAgain={jest.fn()} partnerName="Kavya" session={session()} userId={ME} />
    );

    fireEvent.changeText(screen.getByTestId("petals-solve-input"), " Paris ");
    await act(async () => {
      fireEvent.press(screen.getByTestId("petals-solve"));
    });

    expect(mockSubmitSecretGuess).toHaveBeenCalledWith({ sessionId: SESSION_ID, guess: { word: "paris" } });
  });
});

describe("HeartToHeartGame", () => {
  const session = (overrides: Partial<HeartToHeartSession> = {}): HeartToHeartSession => ({
    ...baseSession,
    currentTurnUserId: null,
    gameType: "heart_to_heart",
    state: { level: "deep", questions: PROMPTS },
    ...overrides,
  });

  it("writes an answer for each question, then sends them", async () => {
    renderWithQueries(
      <HeartToHeartGame
        answers={{ mine: null, partner: null }}
        isStartingAgain={false}
        onPlayAgain={jest.fn()}
        partnerName="Kavya"
        session={session()}
        userId={ME}
      />
    );

    for (const answer of ["Coffee with you", "Walking", "Noodles"]) {
      fireEvent.changeText(screen.getByTestId("heart-answer"), answer);
      await act(async () => {
        fireEvent.press(screen.getByTestId("heart-next"));
      });
    }

    expect(mockSubmitGameAnswer).toHaveBeenCalledWith({
      sessionId: SESSION_ID,
      answer: { answers: ["Coffee with you", "Walking", "Noodles"] },
    });
  });
});

describe("FinishSentenceGame", () => {
  const session = (overrides: Partial<FinishSentenceSession> = {}): FinishSentenceSession => ({
    ...baseSession,
    currentTurnUserId: null,
    gameType: "finish_sentence",
    state: { questions: PROMPTS, ratings: {} },
    ...overrides,
  });

  it("rates each of the partner's guesses once the round is over", async () => {
    renderWithQueries(
      <FinishSentenceGame
        answers={{
          mine: { mine: ["a", "b", "c"], guesses: ["d", "e", "f"] },
          partner: { mine: ["g", "h", "i"], guesses: ["a", "x", "c"] },
        }}
        isStartingAgain={false}
        onPlayAgain={jest.fn()}
        partnerName="Kavya"
        session={session({ status: "finished", submittedUserIds: [ME, PARTNER] })}
        userId={ME}
      />
    );

    expect(await screen.findByTestId("sentence-send-ratings")).toBeTruthy();
    fireEvent.press(screen.getByTestId("sentence-rate-0-2"));
    fireEvent.press(screen.getByTestId("sentence-rate-1-0"));
    fireEvent.press(screen.getByTestId("sentence-rate-2-1"));
    await act(async () => {
      fireEvent.press(screen.getByTestId("sentence-send-ratings"));
    });

    expect(mockRateFinishSentence).toHaveBeenCalledWith({ sessionId: SESSION_ID, ratings: [2, 0, 1] });
  });
});

describe("Doodle rounds", () => {
  const session = (overrides: Partial<DoodleSession> = {}, state: Partial<DoodleSession["state"]> = {}): DoodleSession => ({
    ...baseSession,
    createdBy: PARTNER,
    currentTurnUserId: ME,
    gameType: "doodle_guess",
    state: {
      strokes: [{ c: "#231a16", w: 8, p: [1, 1, 9, 9] }],
      word_pattern: "___",
      guesses: [],
      max_guesses: 3,
      ...state,
    },
    ...overrides,
  });

  it("offers decoys of the same difficulty, never the word itself", () => {
    const decoys = pickDoodleDecoys("cat");
    expect(decoys).toHaveLength(3);
    expect(decoys).not.toContain("cat");
    decoys.forEach((decoy) => expect(doodleDifficultyOf(decoy)).toBe(doodleDifficultyOf("cat")));
  });

  it("guesses by tapping one of the four words", async () => {
    renderWithQueries(<DoodleGuessForm session={session({}, { max_guesses: 1, choices: ["dog", "cat", "fish", "bird"] })} />);

    expect(screen.queryByTestId("doodle-guess-input")).toBeNull();
    await act(async () => {
      fireEvent.press(screen.getByTestId("doodle-choice-1"));
    });

    expect(mockSubmitDoodleGuess).toHaveBeenCalledWith({ sessionId: SESSION_ID, guess: "cat" });
  });

  it("starts the guess timer only for the guesser", async () => {
    const timed = session({}, { guess_seconds: 30 });
    const { unmount } = renderWithQueries(
      <DoodleGame answers={{ mine: null, partner: null }} onDrawAgain={jest.fn()} partnerName="Kavya" session={timed} userId={ME} />
    );
    await act(async () => undefined);
    expect(mockOpenDoodleRound).toHaveBeenCalledWith(SESSION_ID);
    unmount();

    mockOpenDoodleRound.mockClear();
    renderWithQueries(
      <DoodleGame
        answers={{ mine: { word: "cat" }, partner: null }}
        onDrawAgain={jest.fn()}
        partnerName="Kavya"
        session={timed}
        userId={PARTNER}
      />
    );
    await act(async () => undefined);
    expect(mockOpenDoodleRound).not.toHaveBeenCalled();
  });

  it("says when time ran out", async () => {
    renderWithQueries(
      <DoodleGame
        answers={{ mine: null, partner: { word: "cat" } }}
        onDrawAgain={jest.fn()}
        partnerName="Kavya"
        session={session(
          { status: "finished", currentTurnUserId: null },
          { guess_seconds: 30, result: { guessed: false, word: "cat", timed_out: true } }
        )}
        userId={ME}
      />
    );

    expect(await screen.findByText("Time ran out")).toBeTruthy();
    expect(screen.getByText('The word was "cat".')).toBeTruthy();
  });
});
