import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { WhereBody } from "@/features/location/components/WhereBody";
import {
  cleanPlaceLabel,
  isShareLive,
  neighborhoodLabelFromAddress,
  normalizeCoordinate,
  separationCopy,
  shareDisclosure,
} from "@/features/location/logic";
import type { LocationPlace, LocationShare } from "@/features/location/types";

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

  it("describes two places without drawing a path", () => {
    const here = place("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", 19.08, 72.88, "Bandra");
    const nearby = place("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", 19.08, 72.89, "Bandra");
    const away = place("cccccccc-cccc-4ccc-8ccc-cccccccccccc", 28.61, 77.21, "Delhi");

    expect(separationCopy(here, nearby)).toBe("In the same neighborhood");
    expect(separationCopy(here, away)).toMatch(/^About [\d,]+ km apart$/);
    expect(shareDisclosure("Kavya", "8:40 PM")).toBe(
      "Kavya can see where you are on the map until 8:40 PM. Not the path you took."
    );
  });

  it("offers a share when nobody is sharing, and never a last-seen line", () => {
    const onStart = jest.fn();
    render(
      <WhereBody
        access="unknown"
        isStarting={false}
        isStopping={false}
        notice={null}
        onStart={onStart}
        onStop={jest.fn()}
        ownShare={null}
        partnerName="Kavya"
        partnerShare={null}
      />
    );

    expect(screen.getByText("Kavya isn't sharing where they are.")).toBeTruthy();
    expect(screen.queryByText(/last seen/i)).toBeNull();
    expect(screen.queryByText(/stopped sharing/i)).toBeNull();
    fireEvent.press(screen.getByLabelText("Share where you are for 2 hours"));
    expect(onStart).toHaveBeenCalledWith(120);
    expect(isShareLive({ endsAt: null })).toBe(true);
  });

  it("shows the live spots and lets only you stop your own share", () => {
    const onStop = jest.fn();
    const own = share(ME, [place("dddddddd-dddd-4ddd-8ddd-dddddddddddd", 19.08, 72.88, "Bandra")]);
    const partner = share(PARTNER, [
      place("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", 28.61, 77.21, null),
    ]);

    render(
      <WhereBody
        access="background"
        isStarting={false}
        isStopping={false}
        notice={null}
        onStart={jest.fn()}
        onStop={onStop}
        ownShare={own}
        partnerName="Kavya"
        partnerShare={partner}
      />
    );

    expect(screen.getByText(/Not the path you took/)).toBeTruthy();
    expect(screen.getByText("Only you can stop it, and stopping deletes what was shared.")).toBeTruthy();
    expect(screen.getByText("Near Bandra")).toBeTruthy();
    expect(screen.getByText("A new place")).toBeTruthy();
    expect(screen.queryByTestId("where-partner-stop")).toBeNull();
    expect(screen.queryByText("19.08")).toBeNull();
    fireEvent.press(screen.getByTestId("where-stop"));
    expect(onStop).toHaveBeenCalledWith(ME);
  });
});
