import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import { WhereBody } from "@/features/location/components/WhereBody";
import {
  apartCopy,
  cleanPlaceLabel,
  isShareLive,
  liveUntilCopy,
  neighborhoodLabelFromAddress,
  normalizeCoordinate,
  noteTime,
} from "@/features/location/logic";
import type { LocationNote, LocationPlace, LocationShare } from "@/features/location/types";

const ME = "11111111-1111-4111-8111-111111111111";
const PARTNER = "22222222-2222-4222-8222-222222222222";

function place(id: string, latitude: number, longitude: number, label: string | null): LocationPlace {
  return {
    id,
    latitude,
    longitude,
    placeLabel: label,
    arrivedAt: "2026-11-28T12:10:00.000Z",
  };
}

function share(userId: string, places: LocationPlace[]): LocationShare {
  return {
    id: userId,
    coupleId: "33333333-3333-4333-8333-333333333333",
    userId,
    startedAt: "2026-11-28T12:00:00.000Z",
    endsAt: "2026-11-28T14:00:00.000Z",
    places,
  };
}

function note(id: string, userId: string, body: string): LocationNote {
  return {
    id,
    userId,
    body,
    latitude: 12.97,
    longitude: 77.59,
    placeLabel: "Ashok Nagar",
    createdAt: "2026-11-28T12:10:00.000Z",
  };
}

function renderBody(overrides: Partial<Parameters<typeof WhereBody>[0]> = {}) {
  const props: Parameters<typeof WhereBody>[0] = {
    myName: "Aarav",
    partnerName: "Kavya",
    ownUserId: ME,
    ownShare: null,
    partnerShare: null,
    notes: [],
    selectedNoteId: null,
    access: "unknown",
    notice: null,
    isStarting: false,
    isStopping: false,
    isDropping: false,
    onStart: jest.fn(),
    onStop: jest.fn(),
    onDropNote: jest.fn(async () => true),
    onDeleteNote: jest.fn(),
    onSelectNote: jest.fn(),
    ...overrides,
  };
  render(<WhereBody {...props} />);
  return props;
}

describe("location sharing", () => {
  it("keeps a street-level fix and drops a street number", () => {
    expect(normalizeCoordinate(19.076054, 90)).toBe(19.076054);
    expect(normalizeCoordinate(72.8777, 180)).toBe(72.8777);
    expect(normalizeCoordinate(Number.NaN, 90)).toBeNull();
    expect(normalizeCoordinate(120, 90)).toBeNull();
    expect(cleanPlaceLabel("Bandra West")).toBe("Bandra West");
    expect(cleanPlaceLabel("221 Baker Street")).toBeNull();
    expect(
      neighborhoodLabelFromAddress({
        district: "12th Road",
        city: "Mumbai",
        street: "ignored",
      } as { district: string; city: string })
    ).toBe("Mumbai");
  });

  it("says how far apart you are and when notes were pinned", () => {
    const here = place("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", 19.08, 72.88, "Bandra");
    const nextDoor = place("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", 19.0805, 72.8805, "Bandra");
    const nearby = place("cccccccc-cccc-4ccc-8ccc-cccccccccccc", 19.08, 72.89, "Bandra");
    const away = place("dddddddd-dddd-4ddd-8ddd-dddddddddddd", 28.61, 77.21, "Delhi");

    expect(apartCopy(here, nextDoor)).toBe("Together");
    expect(apartCopy(here, nearby)).toBe("1.1 km apart");
    expect(apartCopy(here, away)).toMatch(/^[\d,]+ km apart$/);
    expect(liveUntilCopy(null)).toBe("Live until you stop");

    const now = new Date(2026, 10, 29, 18, 0);
    expect(noteTime(new Date(2026, 10, 29, 9, 5).toISOString(), now)).not.toMatch(/Yesterday/);
    expect(noteTime(new Date(2026, 10, 28, 9, 5).toISOString(), now)).toMatch(/^Yesterday, /);
  });

  it("offers a live share and a note when nobody is sharing", async () => {
    const props = renderBody();

    expect(screen.getByText("Share live location with Kavya")).toBeTruthy();
    expect(screen.queryByText(/can't|cannot|not the path/i)).toBeNull();
    fireEvent.press(screen.getByLabelText("Share live location for 2 hours"));
    expect(props.onStart).toHaveBeenCalledWith(120);
    expect(isShareLive({ endsAt: null })).toBe(true);

    fireEvent.press(screen.getByText("On my way"));
    fireEvent.press(screen.getByTestId("where-note-send"));
    await waitFor(() => expect(props.onDropNote).toHaveBeenCalledWith("On my way"));
    await waitFor(() => expect(screen.getByTestId("where-note-input").props.value).toBe(""));
  });

  it("shows who is live, and lets you stop your share and delete only your notes", () => {
    const own = share(ME, [place("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", 19.08, 72.88, "Bandra")]);
    const partner = share(PARTNER, [place("ffffffff-ffff-4fff-8fff-ffffffffffff", 28.61, 77.21, null)]);
    const props = renderBody({
      ownShare: { ...own, endsAt: null },
      partnerShare: partner,
      access: "background",
      notes: [
        note("11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa", PARTNER, "At the bus stand"),
        note("22222222-aaaa-4aaa-8aaa-aaaaaaaaaaaa", ME, "Reached"),
      ],
    });

    expect(screen.getByText("Kavya is live")).toBeTruthy();
    expect(screen.getByText("Live until you stop")).toBeTruthy();
    expect(screen.getByText("Near Bandra")).toBeTruthy();
    expect(screen.getByText("At the bus stand")).toBeTruthy();
    expect(screen.getAllByLabelText("Delete note")).toHaveLength(1);
    expect(screen.queryByText("19.08")).toBeNull();

    fireEvent.press(screen.getByText("At the bus stand"));
    expect(props.onSelectNote).toHaveBeenCalledWith("11111111-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    fireEvent.press(screen.getByLabelText("Delete note"));
    expect(props.onDeleteNote).toHaveBeenCalledWith("22222222-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
    fireEvent.press(screen.getByTestId("where-stop"));
    expect(props.onStop).toHaveBeenCalledWith(ME);
  });
});
