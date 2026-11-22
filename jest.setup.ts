import { afterEach, jest } from "@jest/globals";
import { cleanup } from "@testing-library/react-native";
import "react-native-gesture-handler/jestSetup";

(globalThis as { __DEV__?: boolean }).__DEV__ = false;

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
jest.mock("react-native-worklets", () => require("react-native-worklets/src/mock"));
// Tests run as if Reduce Motion were on, so bursts and loops never end up in rendered output.
jest.mock("react-native-reanimated", () => ({
  ...jest.requireActual<Record<string, unknown>>("react-native-reanimated/mock"),
  useReducedMotion: () => true,
}));

jest.mock("expo-font", () => ({
  ...jest.requireActual<typeof import("expo-font")>("expo-font"),
  isLoaded: () => true,
}));

jest.mock("expo-video", () => ({
  VideoView: () => null,
  useVideoPlayer: () => ({}),
}));

jest.mock("expo-camera", () => ({
  CameraView: () => null,
  useCameraPermissions: () => [null, jest.fn()],
  useMicrophonePermissions: () => [null, jest.fn()],
}));

afterEach(() => {
  cleanup();
});
