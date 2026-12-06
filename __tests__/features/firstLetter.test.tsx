import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { FirstLetterScreen } from "@/features/settings/screens/FirstLetterScreen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true }),
  usePathname: () => "/letter",
}));

const SAFE_AREA_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe("FirstLetterScreen", () => {
  it("tells the story without naming anyone", () => {
    render(
      <SafeAreaProvider initialMetrics={SAFE_AREA_METRICS}>
        <FirstLetterScreen />
      </SafeAreaProvider>
    );

    expect(screen.getAllByText("The first letter").length).toBeGreaterThan(0);
    expect(screen.getByText("Hi you,")).toBeTruthy();
    expect(screen.getByText(/the name\?/)).toBeTruthy();
    expect(screen.getByText(/the one who made it/)).toBeTruthy();

    const everything = JSON.stringify(screen.toJSON()).toLowerCase();
    expect(everything).not.toContain("aritra");
    expect(everything).not.toContain("tania");
  });
});
