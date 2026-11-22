import { StyleSheet, View } from "react-native";

import { Entrance } from "@/components/motion";
import { AppText } from "@/components/ui";
import { CapsuleCard } from "@/features/capsules/components/CapsuleCard";
import type { CapsuleListItem as CapsuleListItemModel } from "@/features/capsules/types";
import { spacing } from "@/theme/tokens";

type CapsuleListProps = {
  capsules: CapsuleListItemModel[];
  onCapsulePress: (capsuleId: string) => void;
};

const SECTIONS: { title: string; matches: (item: CapsuleListItemModel) => boolean }[] = [
  { title: "Ready to open", matches: (item) => item.status === "openable" },
  {
    title: "Waiting for their day",
    matches: (item) => item.status !== "openable" && item.status !== "opened",
  },
  { title: "Opened together", matches: (item) => item.status === "opened" },
];

export function CapsuleList({ capsules, onCapsulePress }: CapsuleListProps) {
  const sections = SECTIONS.map((section) => ({
    title: section.title,
    items: capsules.filter(section.matches),
  })).filter((section) => section.items.length > 0);
  const firstIndexBySection = sections.map((_, sectionIndex) =>
    sections.slice(0, sectionIndex).reduce((count, section) => count + section.items.length, 0)
  );

  return (
    <View style={styles.container}>
      {sections.map((section, sectionIndex) => (
        <View key={section.title} style={styles.section}>
          <AppText color="textSecondary" variant="overline">
            {section.title} · {section.items.length}
          </AppText>
          {section.items.map((capsuleItem, itemIndex) => (
            <Entrance index={firstIndexBySection[sectionIndex] + itemIndex} key={capsuleItem.capsule.id}>
              <CapsuleCard item={capsuleItem} onPress={onCapsulePress} />
            </Entrance>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
});
