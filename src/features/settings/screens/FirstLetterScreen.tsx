import { StyleSheet, View } from "react-native";

import { Entrance } from "@/components/motion";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Card, Screen } from "@/components/ui";
import { colors, radii, spacing } from "@/theme/tokens";

// The maker stays anonymous on purpose: no names, no handles, no photos. Keep it that way.
const STORY: readonly { emoji: string; title: string; paragraphs: readonly string[] }[] = [
  {
    emoji: "💌",
    title: "Where it started",
    paragraphs: [
      "I made Tara for one person: the girl I love. This app was dedicated to her before it was anything else.",
      "I wanted a place that belonged only to the two of us. No feed, no audience, nobody to perform for. Somewhere small and calm where we could leave each other something sweet and know it would be waiting.",
    ],
  },
  {
    emoji: "🌙",
    title: "What I wanted it to be",
    paragraphs: [
      "Most apps want more of your attention. I wanted one that gives it back to the person you care about.",
      "A ritual to answer together. A capsule to open later. A silly doodle to guess on a slow afternoon. Little moments that say \"I was thinking of you\" without needing a long message.",
    ],
  },
  {
    emoji: "🔒",
    title: "Why it's so private",
    paragraphs: [
      "Love is already loud enough in your head. Out loud, it should be yours to share, and only with who you choose.",
      "That's why Tara is built for exactly two people, and why nobody else, including me, is meant to be reading over your shoulder.",
    ],
  },
  {
    emoji: "✨",
    title: "About the name",
    paragraphs: [
      "Tara is a little secret. It's made from the two of us, a piece of each. I'll leave it at that.",
      "I've kept our names out of this app on purpose. Tara is about you and your person, not about us.",
    ],
  },
];

export function FirstLetterScreen() {
  const goBack = useGoBack("/(settings)");

  return (
    <Screen onBack={goBack} scroll subtitle="Why Tara exists, in the words of the one who made it." title="The first letter">
      <Entrance>
        <View style={styles.hero}>
          <View style={styles.heroBadge}>
            <AppText maxFontSizeMultiplier={1} style={styles.heroEmoji}>
              💗
            </AppText>
          </View>
          <AppText align="center" variant="headline">
            Made for two
          </AppText>
          <AppText align="center" color="textSecondary" variant="bodyMuted">
            Built with love, for her, and now for you and yours.
          </AppText>
        </View>
      </Entrance>

      {STORY.map((section, index) => (
        <Entrance index={index + 1} key={section.title}>
          <Card>
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <AppText maxFontSizeMultiplier={1} style={styles.sectionEmoji}>
                  {section.emoji}
                </AppText>
                <AppText style={styles.sectionTitle} variant="subtitle">
                  {section.title}
                </AppText>
              </View>
              {section.paragraphs.map((paragraph) => (
                <AppText color="textSecondary" key={paragraph} variant="bodyMuted">
                  {paragraph}
                </AppText>
              ))}
            </View>
          </Card>
        </Entrance>
      ))}

      <Entrance index={STORY.length + 1}>
        <View style={styles.closing}>
          <AppText align="center" variant="subtitle">
            Thank you for being here.
          </AppText>
          <AppText align="center" color="textSecondary" variant="bodyMuted">
            Go be soft with each other.
          </AppText>
          <AppText align="center" color="textTertiary" variant="caption">
            With love, the maker
          </AppText>
        </View>
      </Entrance>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  heroBadge: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    height: 72,
    justifyContent: "center",
    width: 72,
  },
  heroEmoji: {
    fontSize: 34,
    lineHeight: 42,
  },
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  sectionEmoji: {
    fontSize: 24,
    lineHeight: 30,
  },
  sectionTitle: {
    flex: 1,
  },
  closing: {
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
});
