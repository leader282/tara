import { Image, StyleSheet, View } from "react-native";

import { AppText, Card, Icon } from "@/components/ui";
import { todayIn, todaysPick, youtubeThumbnail } from "@/features/music/logic";
import type { SongPick } from "@/features/music/types";
import { colors, radii, spacing } from "@/theme/tokens";

type SongOfTheDayCardProps = {
  picks: SongPick[];
  userId: string | null;
  partnerId: string;
  partnerName: string;
  myTimeZone: string;
  partnerTimeZone: string;
  onOpen: () => void;
};

export function SongOfTheDayCard({
  picks,
  userId,
  partnerId,
  partnerName,
  myTimeZone,
  partnerTimeZone,
  onOpen,
}: SongOfTheDayCardProps) {
  const theirs = todaysPick(picks, partnerId, todayIn(partnerTimeZone));
  const mine = todaysPick(picks, userId, todayIn(myTimeZone));
  const featured = theirs ?? mine;

  let eyebrow = "Song of the day";
  let title = "Pick a song for today";
  let detail = `Share one with ${partnerName}, then listen together.`;
  if (theirs) {
    eyebrow = `${partnerName}'s song today`;
    title = theirs.title;
    detail = theirs.note ? `“${theirs.note}”` : "Tap to listen together";
  } else if (mine) {
    eyebrow = "Your song today";
    title = mine.title;
    detail = `Waiting for ${partnerName}'s pick`;
  }

  return (
    <Card accessibilityLabel={`${eyebrow}. ${title}`} onPress={onOpen} padding="md" testID="home-song-of-the-day">
      <View style={styles.row}>
        {featured ? (
          <Image source={{ uri: youtubeThumbnail(featured.videoId) }} style={styles.thumb} />
        ) : (
          <View style={[styles.thumb, styles.emptyThumb]}>
            <Icon color="primaryStrong" name="musical-notes" size={24} />
          </View>
        )}
        <View style={styles.copy}>
          <AppText color="primaryStrong" variant="caption">
            {eyebrow}
          </AppText>
          <AppText numberOfLines={1} variant="label">
            {title}
          </AppText>
          <AppText color="textSecondary" numberOfLines={1} variant="caption">
            {detail}
          </AppText>
        </View>
        <Icon color="textTertiary" name={theirs ? "headset-outline" : "arrow-forward"} size={18} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  thumb: {
    borderRadius: radii.sm,
    height: 48,
    width: 64,
  },
  emptyThumb: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    gap: 1,
  },
});
