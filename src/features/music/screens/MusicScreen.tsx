import { useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { useRouter } from "expo-router";

import { Entrance } from "@/components/motion";
import { useToast } from "@/components/feedback/ToastProvider";
import { useGoBack } from "@/components/navigation/useGoBack";
import { AppText, Button, EmptyState, ErrorState, Icon, LoadingState, Screen, SectionHeader } from "@/components/ui";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { useCoupleHome } from "@/features/couple/hooks/useCoupleHome";
import { SongCard } from "@/features/music/components/SongCard";
import { SongPicker } from "@/features/music/components/SongPicker";
import { useShareSong } from "@/features/music/hooks/useMusicActions";
import { useSongPicks } from "@/features/music/hooks/useSongPicks";
import { pickDayLabel, todayIn, todaysPick, youtubeWatchUrl } from "@/features/music/logic";
import type { SongPick } from "@/features/music/types";
import { getDeviceTimeZone } from "@/lib/dates/timezone";
import { confirmHaptic } from "@/lib/haptics/haptics";
import { colors, radii, spacing } from "@/theme/tokens";

export function listenHref(pick: Pick<SongPick, "videoId" | "title">) {
  return {
    pathname: "/(couple)/music/listen" as const,
    params: { videoId: pick.videoId, title: pick.title },
  };
}

export function MusicScreen() {
  const router = useRouter();
  const goBack = useGoBack("/(couple)");
  const toast = useToast();
  const { user } = useAuth();
  const coupleHome = useCoupleHome();
  const paired = coupleHome.state.status === "paired" ? coupleHome.state.data : null;
  const partnerName = paired?.partnerProfile.display_name ?? "Your partner";
  const partnerId = paired?.partnerProfile.id ?? null;
  const songs = useSongPicks(paired?.couple.id);
  const share = useShareSong();
  const [changing, setChanging] = useState(false);
  const backProps = { backLabel: "Back home", onBack: goBack };

  if (coupleHome.isLoading || songs.isLoading) {
    return (
      <Screen centered {...backProps}>
        <LoadingState label="Finding your songs..." />
      </Screen>
    );
  }

  if (!paired) {
    return (
      <Screen centered {...backProps}>
        <EmptyState description="Music opens once you're both here." icon="musical-notes-outline" title="Not yet" />
      </Screen>
    );
  }

  if (songs.friendlyError) {
    return (
      <Screen centered {...backProps}>
        <ErrorState message={songs.friendlyError} onRetry={() => void songs.refetch()} title="Couldn't load your songs" />
      </Screen>
    );
  }

  const myToday = todayIn(paired.currentUserProfile.timezone ?? getDeviceTimeZone());
  const partnerToday = todayIn(paired.partnerProfile.timezone ?? getDeviceTimeZone());
  const mine = todaysPick(songs.picks, user?.id, myToday);
  const theirs = todaysPick(songs.picks, partnerId, partnerToday);
  const earlier = songs.picks.filter((pick) => pick.id !== mine?.id && pick.id !== theirs?.id);
  const showPicker = !mine || changing;

  const handleShare = (song: Parameters<typeof share.mutate>[0]) => {
    share.mutate(song, {
      onSuccess: () => {
        confirmHaptic();
        setChanging(false);
        toast.show({ tone: "success", title: "Shared", message: `${partnerName} can listen to it today.` });
      },
    });
  };

  return (
    <Screen {...backProps} eyebrow="🎵  Music" scroll testID="music" title="Song of the day">
      <Entrance>
        <Button
          icon="headset"
          onPress={() => router.push(theirs ? listenHref(theirs) : mine ? listenHref(mine) : "/(couple)/music/listen")}
          testID="music-listen-together"
          title="Listen together"
        />
        <AppText color="textSecondary" style={styles.hint} variant="caption">
          {"You'll both hear the same song at the same moment. Keep Tara open while you listen."}
        </AppText>
      </Entrance>

      <Entrance index={1}>
        <SectionHeader title={`${partnerName}'s song`} />
        {theirs ? (
          <SongCard
            channel={theirs.channel}
            eyebrow="Today"
            note={theirs.note}
            testID="music-partner-pick"
            title={theirs.title}
            videoId={theirs.videoId}
          >
            <Button icon="headset" onPress={() => router.push(listenHref(theirs))} size="sm" title="Listen together" />
            <Button
              icon="logo-youtube"
              onPress={() => void Linking.openURL(youtubeWatchUrl(theirs.videoId))}
              size="sm"
              title="YouTube"
              variant="ghost"
            />
          </SongCard>
        ) : (
          <View style={styles.waiting}>
            <AppText color="textSecondary" variant="body">
              {`${partnerName} hasn't picked a song today yet.`}
            </AppText>
          </View>
        )}
      </Entrance>

      <Entrance index={2}>
        <SectionHeader title="Your song" />
        {mine && !changing ? (
          <SongCard
            channel={mine.channel}
            eyebrow="Today"
            note={mine.note}
            testID="music-my-pick"
            title={mine.title}
            videoId={mine.videoId}
          >
            <Button icon="swap-horizontal" onPress={() => setChanging(true)} size="sm" title="Change" variant="secondary" />
          </SongCard>
        ) : null}
        {showPicker ? (
          <SongPicker
            isSubmitting={share.isPending}
            onCancel={mine ? () => setChanging(false) : undefined}
            onSubmit={(song, note) => handleShare({ ...song, note })}
            submitError={share.friendlyError}
            submitLabel={mine ? "Share this instead" : "Share as today's song"}
            withNote
          />
        ) : null}
      </Entrance>

      {earlier.length > 0 ? (
        <Entrance index={3}>
          <SectionHeader title="Earlier" />
          <View style={styles.history}>
            {earlier.map((pick) => (
              <Pressable
                accessibilityLabel={`Listen together to ${pick.title}`}
                accessibilityRole="button"
                key={pick.id}
                onPress={() => router.push(listenHref(pick))}
                style={({ pressed }) => [styles.historyRow, pressed ? styles.historyPressed : null]}
              >
                <View style={styles.historyCopy}>
                  <AppText numberOfLines={1} variant="label">
                    {pick.title}
                  </AppText>
                  <AppText color="textSecondary" numberOfLines={1} variant="caption">
                    {`${pick.userId === user?.id ? "You" : partnerName} · ${pickDayLabel(pick.pickedOn, myToday)}`}
                  </AppText>
                </View>
                <Icon color="primary" name="headset-outline" size={18} />
              </Pressable>
            ))}
          </View>
        </Entrance>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: {
    marginTop: spacing.sm,
    textAlign: "center",
  },
  waiting: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  history: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  historyRow: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  historyPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  historyCopy: {
    flex: 1,
    gap: 2,
  },
});
