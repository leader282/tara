import type { ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";

import { AppText } from "@/components/ui";
import { youtubeThumbnail } from "@/features/music/logic";
import { colors, radii, spacing } from "@/theme/tokens";

type SongCardProps = {
  eyebrow: string;
  videoId: string;
  title: string;
  channel: string | null;
  note?: string | null;
  children?: ReactNode;
  testID?: string;
};

export function SongCard({ eyebrow, videoId, title, channel, note, children, testID }: SongCardProps) {
  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.row}>
        <Image accessibilityIgnoresInvertColors source={{ uri: youtubeThumbnail(videoId) }} style={styles.thumb} />
        <View style={styles.copy}>
          <AppText color="primaryStrong" variant="caption">
            {eyebrow}
          </AppText>
          <AppText numberOfLines={2} variant="bodyStrong">
            {title}
          </AppText>
          {channel ? (
            <AppText color="textSecondary" numberOfLines={1} variant="caption">
              {channel}
            </AppText>
          ) : null}
        </View>
      </View>
      {note ? (
        <AppText color="textSecondary" style={styles.note} variant="body">
          {`“${note}”`}
        </AppText>
      ) : null}
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    gap: spacing.md,
    padding: spacing.lg,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  thumb: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    height: 64,
    width: 86,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  note: {
    fontStyle: "italic",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
