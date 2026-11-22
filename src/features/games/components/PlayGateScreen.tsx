import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import { EmptyState, ErrorState, LoadingState, Screen } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import type { UseCoupleHomeResult } from "@/features/couple/hooks/useCoupleHome";
import { queryKeys } from "@/lib/query/queryKeys";

type PlayGateScreenProps = {
  coupleHome: UseCoupleHomeResult;
  onBack?: () => void;
  backLabel?: string;
};

/** What Play shows until the couple space is ready for two. */
export function PlayGateScreen({ coupleHome, onBack, backLabel }: PlayGateScreenProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const screenProps = onBack ? { backLabel, onBack } : { edges: ["top" as const] };

  const handleRetry = () => {
    if (user?.id) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.couple.home(user.id) });
    }
  };

  if (coupleHome.isLoading || coupleHome.state.status === "loading") {
    return (
      <Screen centered {...screenProps}>
        <LoadingState label="Getting your games ready..." />
      </Screen>
    );
  }

  if (coupleHome.error || coupleHome.state.status === "invariant_error") {
    return (
      <Screen centered {...screenProps}>
        <ErrorState
          message={coupleHome.friendlyError ?? "We couldn't open your games right now."}
          onRetry={handleRetry}
          title="Couldn't open Play"
        />
      </Screen>
    );
  }

  if (coupleHome.state.status === "waiting") {
    return (
      <Screen centered {...screenProps}>
        <EmptyState
          actionLabel="View invite"
          description="Games open up once your partner joins."
          icon="hourglass-outline"
          onActionPress={() => router.replace("/(invite)/waiting")}
          title="Waiting for your partner"
        />
      </Screen>
    );
  }

  return (
    <Screen centered {...screenProps}>
      <EmptyState
        actionLabel="Open invite setup"
        description="Games unlock once your couple space is active."
        icon="game-controller-outline"
        onActionPress={() => router.replace("/(invite)")}
        title="Your games are waiting"
      />
    </Screen>
  );
}
