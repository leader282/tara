import { StyleSheet, View } from "react-native";

import { Entrance } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Card, Screen } from "@/components/ui";
import { spacing } from "@/theme/tokens";

// The maker stays anonymous on purpose: no names, no handles, no photos. Keep it that way.
const LETTER: readonly string[] = [
  "I made Tara for one person, the girl I love. Before it had a name or a single screen, it was already hers.",
  "We wanted a little corner of the world that was only ours. Somewhere to leave each other a song, a silly doodle or a note for later, and know it would still be there when the other one found it.",
  "I didn't want another app that keeps you scrolling. If Tara does its job, you'll open it for a minute, smile, and go back to your day feeling a bit closer to your person.",
  "It's only the two of you in here. Nobody else is meant to read what you write, me included.",
  "And the name? It's made from both of us, a little piece of each. That's all I'll say about it.",
  "Thank you for letting it be a small part of your story. I hope it gives you as many quiet, happy moments as it's given us.",
];

export function FirstLetterScreen() {
  const goBack = useGoBack("/(settings)");

  return (
    <Screen onBack={goBack} scroll title="The first letter">
      <Entrance>
        <Card>
          <View style={styles.letter}>
            <AppText variant="subtitle">Hi you,</AppText>
            {LETTER.map((paragraph) => (
              <AppText color="textSecondary" key={paragraph} variant="body">
                {paragraph}
              </AppText>
            ))}
            <View style={styles.signOff}>
              <AppText color="textSecondary" variant="body">
                Be gentle with each other,
              </AppText>
              <AppText variant="subtitle">the one who made it 💗</AppText>
            </View>
          </View>
        </Card>
      </Entrance>
    </Screen>
  );
}

const styles = StyleSheet.create({
  letter: {
    gap: spacing.lg,
  },
  signOff: {
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
});
