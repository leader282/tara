import * as Linking from "expo-linking";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";

import { GateErrorScreen, GateLoadingScreen } from "@/components/ui";
import { completeAuthRedirect } from "@/features/auth/api/authApi";
import { useAuth } from "@/features/auth/hooks/useAuth";

const linkErrorMessage =
  "This link didn't work. It may have expired or already been used. Open the latest email from Tara, or ask for a new one.";

export default function AuthCallbackScreen() {
  const linkingUrl = Linking.useLinkingURL();
  const { isAuthenticated } = useAuth();
  const handledUrlRef = useRef<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const completeConfirmation = async () => {
      const callbackUrl = linkingUrl ?? Linking.getLinkingURL();

      if (!callbackUrl || handledUrlRef.current === callbackUrl) {
        return;
      }

      handledUrlRef.current = callbackUrl;

      try {
        const { isPasswordRecovery } = await completeAuthRedirect(callbackUrl);
        if (isMounted) {
          router.replace(isPasswordRecovery ? "/auth/reset-password" : "/");
        }
      } catch {
        if (isMounted) {
          setErrorMessage(linkErrorMessage);
        }
      }
    };

    void completeConfirmation();

    return () => {
      isMounted = false;
    };
  }, [linkingUrl]);

  if (errorMessage) {
    return (
      <GateErrorScreen
        message={errorMessage}
        // "/" sends a signed-out user to sign-in. The sign-in route itself is closed to a signed-in one.
        onRetry={() => router.replace("/")}
        retryLabel={isAuthenticated ? "Back to Tara" : "Back to sign in"}
        title="That link didn't work"
      />
    );
  }

  return <GateLoadingScreen label="Opening your link..." />;
}
