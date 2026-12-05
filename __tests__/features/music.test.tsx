import { describe, expect, it, jest } from "@jest/globals";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { SongOfTheDayCard } from "@/features/music/components/SongOfTheDayCard";
import { SongPicker } from "@/features/music/components/SongPicker";
import {
  clockOffsetFrom,
  expectedPosition,
  formatPlayback,
  needsResync,
  parseYouTubeId,
  pickDayLabel,
  todayIn,
  todaysPick,
  youtubeWatchUrl,
} from "@/features/music/logic";
import type { ListenState, SongPick } from "@/features/music/types";
import { toMusicActionMessage } from "@/lib/errors/musicErrorMessages";

const mockFetchSongPreview = jest.fn<(videoId: string) => Promise<unknown>>();

jest.mock("@/features/music/api/musicApi", () => ({
  fetchSongPreview: (videoId: string) => mockFetchSongPreview(videoId),
  shareSongOfTheDay: jest.fn(),
  inviteToListen: jest.fn(),
  listSongPicks: jest.fn(async () => []),
}));

const ME = "11111111-1111-4111-8111-111111111111";
const PARTNER = "22222222-2222-4222-8222-222222222222";
const VIDEO = "dQw4w9WgXcQ";

function pick(userId: string, pickedOn: string, overrides: Partial<SongPick> = {}): SongPick {
  return {
    id: `${userId}-${pickedOn}`,
    userId,
    pickedOn,
    videoId: VIDEO,
    title: "Never Gonna Give You Up",
    channel: "Rick Astley",
    note: null,
    createdAt: `${pickedOn}T08:00:00.000Z`,
    ...overrides,
  };
}

describe("music logic", () => {
  it("reads a video id from every kind of YouTube link", () => {
    expect(parseYouTubeId(`https://youtu.be/${VIDEO}?si=abc`)).toBe(VIDEO);
    expect(parseYouTubeId(`https://www.youtube.com/watch?v=${VIDEO}&t=42s`)).toBe(VIDEO);
    expect(parseYouTubeId(`https://m.youtube.com/watch?v=${VIDEO}`)).toBe(VIDEO);
    expect(parseYouTubeId(`https://music.youtube.com/watch?v=${VIDEO}&list=RD`)).toBe(VIDEO);
    expect(parseYouTubeId(`youtube.com/shorts/${VIDEO}`)).toBe(VIDEO);
    expect(parseYouTubeId(`https://www.youtube.com/embed/${VIDEO}`)).toBe(VIDEO);
    expect(parseYouTubeId(VIDEO)).toBe(VIDEO);
    expect(parseYouTubeId("https://vimeo.com/123456")).toBeNull();
    expect(parseYouTubeId("https://www.youtube.com/watch?v=short")).toBeNull();
    expect(parseYouTubeId("hello there")).toBeNull();
    expect(youtubeWatchUrl(VIDEO, 61.8)).toBe(`https://www.youtube.com/watch?v=${VIDEO}&t=61s`);
  });

  it("works out where playback should be on this phone", () => {
    const state: ListenState = { videoId: VIDEO, title: "Song", playing: true, position: 30, at: 10_000, by: PARTNER };
    expect(expectedPosition(state, 12_000)).toBeCloseTo(32);
    // The partner's clock runs 500 ms ahead, so their "10 000" was this phone's 9 500.
    expect(expectedPosition(state, 12_000, 500)).toBeCloseTo(32.5);
    expect(expectedPosition({ ...state, playing: false }, 99_000)).toBe(30);
    expect(needsResync(32.4, 32)).toBe(false);
    expect(needsResync(33, 32)).toBe(true);
    expect(clockOffsetFrom(1_000, 1_700, 1_200)).toBe(600);
    expect(formatPlayback(125.9)).toBe("2:05");
  });

  it("knows each partner's today and labels older picks", () => {
    const now = new Date("2026-12-05T20:00:00.000Z");
    expect(todayIn("Asia/Kolkata", now)).toBe("2026-12-06");
    expect(todayIn("America/New_York", now)).toBe("2026-12-05");
    expect(pickDayLabel("2026-12-05", "2026-12-05")).toBe("Today");
    expect(pickDayLabel("2026-12-04", "2026-12-05")).toBe("Yesterday");
    expect(pickDayLabel("2026-12-01", "2026-12-05")).toBe("Tue, Dec 1");
    const picks = [pick(ME, "2026-12-05"), pick(PARTNER, "2026-12-06")];
    expect(todaysPick(picks, PARTNER, "2026-12-06")?.userId).toBe(PARTNER);
    expect(todaysPick(picks, ME, "2026-12-06")).toBeNull();
  });

  it("explains database refusals in plain words", () => {
    expect(toMusicActionMessage({ message: "That YouTube link could not be read", code: "22023" })).toMatch(
      /doesn't look like a YouTube link/
    );
    expect(toMusicActionMessage({ message: "Give the song a title", code: "22023" })).toBe("Give the song a title.");
    expect(toMusicActionMessage(new Error("Failed to fetch"))).toMatch(/Connection/);
  });
});

describe("song of the day", () => {
  function renderCard(picks: SongPick[]) {
    const onOpen = jest.fn();
    const today = todayIn("UTC");
    render(
      <SongOfTheDayCard
        myTimeZone="UTC"
        onOpen={onOpen}
        partnerId={PARTNER}
        partnerName="Kavya"
        partnerTimeZone="UTC"
        picks={picks.map((item) => ({ ...item, pickedOn: item.pickedOn === "today" ? today : item.pickedOn }))}
        userId={ME}
      />
    );
    return onOpen;
  }

  it("invites you to pick when nobody has", () => {
    const onOpen = renderCard([]);
    expect(screen.getByText("Pick a song for today")).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId("home-song-of-the-day"));
    expect(onOpen).toHaveBeenCalled();
  });

  it("features the partner's song and note", () => {
    renderCard([pick(PARTNER, "today", { note: "For the drive", title: "Golden Hour" })]);
    expect(screen.getByText("Kavya's song today")).toBeOnTheScreen();
    expect(screen.getByText("Golden Hour")).toBeOnTheScreen();
    expect(screen.getByText("“For the drive”")).toBeOnTheScreen();
  });

  it("shows your own pick while waiting for theirs", () => {
    renderCard([pick(ME, "today"), pick(PARTNER, "2020-01-01")]);
    expect(screen.getByText("Your song today")).toBeOnTheScreen();
    expect(screen.getByText("Waiting for Kavya's pick")).toBeOnTheScreen();
  });
});

describe("song picker", () => {
  function renderPicker() {
    const onSubmit = jest.fn();
    const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <SongPicker onSubmit={onSubmit} submitLabel="Share as today's song" withNote />
      </QueryClientProvider>
    );
    return onSubmit;
  }

  it("finds the song from a link and shares it with a note", async () => {
    mockFetchSongPreview.mockResolvedValueOnce({ videoId: VIDEO, title: "Never Gonna Give You Up", channel: "Rick Astley" });
    const onSubmit = renderPicker();

    fireEvent.changeText(screen.getByTestId("song-link-input"), `https://youtu.be/${VIDEO}`);
    fireEvent.press(screen.getByTestId("song-find"));

    await waitFor(() => expect(screen.getByTestId("song-preview")).toBeOnTheScreen());
    expect(mockFetchSongPreview).toHaveBeenCalledWith(VIDEO);
    fireEvent.changeText(screen.getByTestId("song-note-input"), "  For you  ");
    fireEvent.press(screen.getByTestId("song-submit"));
    expect(onSubmit).toHaveBeenCalledWith(
      { videoId: VIDEO, title: "Never Gonna Give You Up", channel: "Rick Astley" },
      "For you"
    );
  });

  it("refuses a link that isn't YouTube without calling out", async () => {
    renderPicker();
    fireEvent.changeText(screen.getByTestId("song-link-input"), "https://vimeo.com/1");
    fireEvent.press(screen.getByTestId("song-find"));
    await waitFor(() => expect(screen.getByText(/doesn't look like a YouTube link/)).toBeOnTheScreen());
    expect(mockFetchSongPreview).not.toHaveBeenCalledWith("https://vimeo.com/1");
  });
});
