import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useEffect } from "react";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ListenSessionProvider, useClaimListenScreen, useListenSession } from "@/features/music/session/ListenSessionProvider";

const mockPlayerMounts = { mounted: 0, unmounted: 0 };
const mockBroadcast = jest.fn();

jest.mock("@/features/music/components/YouTubePlayer", () => {
  const { forwardRef, useEffect: useMockEffect } = require("react") as typeof import("react");
  const { View } = require("react-native") as typeof import("react-native");
  return {
    YouTubePlayer: forwardRef(function MockPlayer(_props: unknown, _ref: unknown) {
      useMockEffect(() => {
        mockPlayerMounts.mounted += 1;
        return () => {
          mockPlayerMounts.unmounted += 1;
        };
      }, []);
      return <View testID="mock-youtube-player" />;
    }),
  };
});

jest.mock("@/features/music/hooks/useListenTogetherChannel", () => ({
  useListenTogetherChannel: () => ({
    status: "connected",
    partnerHere: false,
    broadcast: mockBroadcast,
    requestSync: jest.fn(),
    getClockOffset: () => 0,
  }),
}));

jest.mock("@/features/auth/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "11111111-1111-4111-8111-111111111111" } }),
}));

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: () => undefined,
}));

jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(async () => undefined),
  deactivateKeepAwake: jest.fn(async () => undefined),
}));

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

// Stands in for the Listen together screen: it loads a song and plays it, then goes away.
function ListenScreen() {
  useClaimListenScreen();
  const session = useListenSession();
  const { begin, act: play } = session;

  useEffect(() => {
    begin({ videoId: "dQw4w9WgXcQ", title: "A song" });
  }, [begin]);

  return (
    <Text onPress={() => play({ playing: true, position: 0 })} testID="screen-play">
      {session.shown?.title ?? "none"}
    </Text>
  );
}

function Harness({ showScreen }: { showScreen: boolean }) {
  return (
    <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
      <ListenSessionProvider coupleId="10000000-0000-4000-8000-000000000001">
        {showScreen ? <ListenScreen /> : <Text>Somewhere else</Text>}
      </ListenSessionProvider>
    </SafeAreaProvider>
  );
}

describe("listen session", () => {
  it("keeps the player alive after the Listen together screen closes, then stops on request", () => {
    const view = render(<Harness showScreen />);

    expect(screen.getAllByTestId("mock-youtube-player")).toHaveLength(1);
    expect(screen.queryByTestId("listen-mini-play-pause")).toBeNull();

    fireEvent.press(screen.getByTestId("screen-play"));
    expect(mockBroadcast).toHaveBeenCalledWith(expect.objectContaining({ videoId: "dQw4w9WgXcQ", playing: true }));

    // Close the screen: the music must not stop, and a small player takes over.
    view.rerender(<Harness showScreen={false} />);
    expect(screen.getAllByTestId("mock-youtube-player")).toHaveLength(1);
    expect(mockPlayerMounts.unmounted).toBe(0);
    expect(screen.getByTestId("listen-mini-play-pause")).toBeTruthy();

    // The corner player can pause for both phones.
    mockBroadcast.mockClear();
    fireEvent.press(screen.getByTestId("listen-mini-play-pause"));
    expect(mockBroadcast).toHaveBeenCalledWith(expect.objectContaining({ playing: false }));

    act(() => {
      fireEvent.press(screen.getByTestId("listen-mini-stop"));
    });
    expect(screen.queryByTestId("mock-youtube-player")).toBeNull();
    expect(screen.queryByTestId("listen-mini-play-pause")).toBeNull();
    expect(mockPlayerMounts.unmounted).toBe(1);
  });
});
