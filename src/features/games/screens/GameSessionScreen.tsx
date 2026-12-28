import { Alert } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useToast } from "@/components/feedback/ToastProvider";
import { useGoBack } from "@/components/navigation/useGoBack";
import { ErrorState, IconButton, LoadingState, Screen } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { ConnectFourGame } from "@/features/games/components/ConnectFourGame";
import { DoodleGame, DoodleGuessForm, isDoodleGuesser } from "@/features/games/components/DoodleGame";
import { DotsAndBoxesGame } from "@/features/games/components/DotsAndBoxesGame";
import { FinishSentenceGame } from "@/features/games/components/FinishSentenceGame";
import { GuessMyAnswerGame } from "@/features/games/components/GuessMyAnswerGame";
import { HeartToHeartGame } from "@/features/games/components/HeartToHeartGame";
import { MemoryMatchGame } from "@/features/games/components/MemoryMatchGame";
import { PetalsGame } from "@/features/games/components/PetalsGame";
import { PlayGateScreen } from "@/features/games/components/PlayGateScreen";
import { ThisOrThatGame } from "@/features/games/components/ThisOrThatGame";
import { TicTacToeGame } from "@/features/games/components/TicTacToeGame";
import { TwoTruthsGame } from "@/features/games/components/TwoTruthsGame";
import { GAME_DETAILS } from "@/features/games/constants";
import { useCancelGame } from "@/features/games/hooks/useGameActions";
import { useGameSession, useGameSummaries } from "@/features/games/hooks/useGameQueries";
import { useOpenGame } from "@/features/games/hooks/useOpenGame";
import type { GameSessionDetail } from "@/features/games/types";
import { toGameActionMessage } from "@/lib/errors/gameErrorMessages";

export function GameSessionScreen() {
  const router = useRouter();
  const toast = useToast();
  const goBack = useGoBack("/(couple)/play");
  const params = useLocalSearchParams<{ sessionId?: string | string[] }>();
  const sessionId = Array.isArray(params.sessionId) ? params.sessionId[0] : params.sessionId;
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const pairedData = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = pairedData?.partnerProfile.display_name ?? "your partner";
  const game = useGameSession(sessionId, user?.id);
  const summaries = useGameSummaries(pairedData?.couple.id);
  const { openGame, pendingGame } = useOpenGame(summaries.summaries);
  const cancelGame = useCancelGame();

  const backProps = { backLabel: "Back to Play", onBack: goBack };

  if (!pairedData) {
    return <PlayGateScreen coupleHome={coupleHome} {...backProps} />;
  }

  if (game.isLoading || !user?.id) {
    return (
      <Screen centered {...backProps}>
        <LoadingState label="Opening your game..." />
      </Screen>
    );
  }

  if (!game.detail) {
    return (
      <Screen centered {...backProps}>
        <ErrorState
          message={game.friendlyError ?? "We couldn't open this game right now."}
          onRetry={() => void game.refetch()}
          title="Couldn't open the game"
        />
      </Screen>
    );
  }

  const detail: GameSessionDetail = game.detail;
  const { session } = detail;
  const details = GAME_DETAILS[session.gameType];
  const userId = user.id;
  const playAgain = () => void openGame(session.gameType, { replace: true });

  const confirmEnd = () => {
    Alert.alert(
      "End this game?",
      `${partnerName} will see it was ended. Anything still hidden stays hidden.`,
      [
        { text: "Keep playing", style: "cancel" },
        {
          text: "End game",
          style: "destructive",
          onPress: () => {
            cancelGame.mutate(session.id, {
              onSuccess: () => router.replace("/(couple)/play"),
              onError: (error) =>
                toast.show({ tone: "warning", title: "Couldn't end the game", message: toGameActionMessage(error) }),
            });
          },
        },
      ]
    );
  };

  const content = (() => {
    switch (detail.gameType) {
      case "this_or_that":
        return (
          <ThisOrThatGame
            answers={detail.answers}
            isStartingAgain={pendingGame === "guess_my_answer"}
            onPlayAgain={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "guess_my_answer":
        return (
          <GuessMyAnswerGame
            answers={detail.answers}
            isStartingAgain={pendingGame === "guess_my_answer"}
            onPlayAgain={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "doodle_guess":
        return (
          <DoodleGame
            answers={detail.answers}
            onDrawAgain={() => router.replace("/(couple)/play/doodle")}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "tic_tac_toe":
        return (
          <TicTacToeGame
            isStartingAgain={pendingGame === "connect_four"}
            onRematch={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "dots_and_boxes":
        return (
          <DotsAndBoxesGame
            isStartingAgain={pendingGame === "dots_and_boxes"}
            onRematch={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "connect_four":
        return (
          <ConnectFourGame
            isStartingAgain={pendingGame === "connect_four"}
            onRematch={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "memory_match":
        return (
          <MemoryMatchGame
            isStartingAgain={pendingGame === "memory_match"}
            onRematch={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "heart_to_heart":
        return (
          <HeartToHeartGame
            answers={detail.answers}
            isStartingAgain={false}
            onPlayAgain={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "finish_sentence":
        return (
          <FinishSentenceGame
            answers={detail.answers}
            isStartingAgain={pendingGame === "finish_sentence"}
            onPlayAgain={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "two_truths":
        return (
          <TwoTruthsGame
            answers={detail.answers}
            onPlayAgain={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
      case "petals":
        return (
          <PetalsGame
            answers={detail.answers}
            onPlayAgain={playAgain}
            partnerName={partnerName}
            session={detail.session}
            userId={userId}
          />
        );
    }
  })();

  const footer =
    detail.gameType === "doodle_guess" && isDoodleGuesser(detail.session, userId) ? (
      <DoodleGuessForm session={detail.session} />
    ) : undefined;

  return (
    <Screen
      {...backProps}
      eyebrow={`${details.emoji}  ${details.pace}`}
      footer={footer}
      headerRight={
        session.status === "active" ? (
          <IconButton
            accessibilityLabel="End this game"
            disabled={cancelGame.isPending}
            icon="close-circle-outline"
            onPress={confirmEnd}
            testID="game-end"
          />
        ) : null
      }
      scroll
      testID={`game-session-${session.gameType}`}
      title={details.name}
    >
      {content}
    </Screen>
  );
}
