import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { completeAuthRedirect, requestPasswordReset } from "@/features/auth/api/authApi";
import { supabase } from "@/lib/supabase/client";

jest.mock("expo-linking", () => ({ createURL: (path: string) => `tara://${path}` }));
jest.mock("@/lib/supabase/client", () => ({
  supabase: {
    auth: {
      resetPasswordForEmail: jest.fn(async () => ({ error: null })),
      setSession: jest.fn(async () => ({ data: { session: null, user: null }, error: null })),
    },
  },
}));

const auth = jest.mocked(supabase.auth);
const tokens = "access_token=a&refresh_token=r";

describe("password reset", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("sends a link that opens the app", async () => {
    await requestPasswordReset("maya@example.com");

    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("maya@example.com", {
      redirectTo: "tara://auth/callback",
    });
  });

  it("tells a reset link apart from a sign-up confirmation", async () => {
    const reset = await completeAuthRedirect(`tara://auth/callback#${tokens}&type=recovery`);
    const signUp = await completeAuthRedirect(`tara://auth/callback#${tokens}&type=signup`);

    expect(reset.isPasswordRecovery).toBe(true);
    expect(signUp.isPasswordRecovery).toBe(false);
  });

  it("rejects an expired link", async () => {
    await expect(
      completeAuthRedirect("tara://auth/callback#error=access_denied&error_description=Email+link+is+invalid")
    ).rejects.toThrow("Email link is invalid");
    expect(auth.setSession).not.toHaveBeenCalled();
  });
});
