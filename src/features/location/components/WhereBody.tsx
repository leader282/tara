import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";

import { AppText, Avatar, Button, Icon, IconButton, InlineMessage } from "@/components/ui";
import {
  NOTE_MAX_LENGTH,
  NOTE_SUGGESTIONS,
  SHARE_DURATIONS,
  type ShareDurationMinutes,
} from "@/features/location/constants";
import type { LocationAccess } from "@/features/location/device";
import { liveUntilCopy, noteTime, placeTitle } from "@/features/location/logic";
import type { LocationNote, LocationShare } from "@/features/location/types";
import { colors, radii, spacing } from "@/theme/tokens";
import { fontFamilies } from "@/theme/typography";

type WhereBodyProps = {
  myName: string;
  partnerName: string;
  ownUserId: string | null;
  ownShare: LocationShare | null;
  partnerShare: LocationShare | null;
  notes: LocationNote[];
  selectedNoteId: string | null;
  access: LocationAccess | "unknown";
  notice: string | null;
  isStarting: boolean;
  isStopping: boolean;
  isDropping: boolean;
  onStart: (minutes: ShareDurationMinutes) => void;
  onStop: (shareId: string) => void;
  onAllow?: () => void;
  onDropNote: (body: string) => Promise<boolean>;
  onDeleteNote: (noteId: string) => void;
  onSelectNote: (noteId: string) => void;
};

function NoteComposer({ isDropping, onDropNote }: Pick<WhereBodyProps, "isDropping" | "onDropNote">) {
  const [draft, setDraft] = useState("");
  const body = draft.trim();
  const canSend = body.length > 0 && !isDropping;

  const send = async () => {
    if (!canSend) {
      return;
    }

    if (await onDropNote(body)) {
      setDraft("");
    }
  };

  return (
    <View style={styles.composer}>
      <ScrollView
        contentContainerStyle={styles.suggestions}
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
      >
        {NOTE_SUGGESTIONS.map((suggestion) => (
          <Pressable
            accessibilityRole="button"
            key={suggestion}
            onPress={() => setDraft(suggestion)}
            style={({ pressed }) => [styles.suggestion, pressed ? styles.suggestionPressed : null]}
          >
            <AppText color="primaryStrong" variant="label">
              {suggestion}
            </AppText>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.inputRow}>
        <Icon color="primary" name="location" size={18} />
        <TextInput
          accessibilityLabel="Note to pin where you are"
          maxLength={NOTE_MAX_LENGTH}
          onChangeText={setDraft}
          onSubmitEditing={() => void send()}
          placeholder="Pin a note where you are"
          placeholderTextColor={colors.textTertiary}
          returnKeyType="send"
          style={styles.input}
          testID="where-note-input"
          value={draft}
        />
        <Pressable
          accessibilityLabel="Pin note"
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={() => void send()}
          style={({ pressed }) => [
            styles.send,
            !canSend ? styles.sendDisabled : null,
            pressed ? styles.sendPressed : null,
          ]}
          testID="where-note-send"
        >
          <Icon color="textInverse" name={isDropping ? "hourglass-outline" : "arrow-up"} size={20} />
        </Pressable>
      </View>
    </View>
  );
}

export function WhereBody({
  myName,
  partnerName,
  ownUserId,
  ownShare,
  partnerShare,
  notes,
  selectedNoteId,
  access,
  notice,
  isStarting,
  isStopping,
  isDropping,
  onStart,
  onStop,
  onAllow,
  onDropNote,
  onDeleteNote,
  onSelectNote,
}: WhereBodyProps) {
  const ownPlace = ownShare?.places[0];
  const partnerPlace = partnerShare?.places[0];

  return (
    <View style={styles.stack} testID="where-screen">
      <NoteComposer isDropping={isDropping} onDropNote={onDropNote} />

      {notice ? <InlineMessage message={notice} tone="danger" /> : null}

      {partnerShare ? (
        <View style={styles.liveRow}>
          <Avatar name={partnerName} size={40} tone="primary" />
          <View style={styles.rowText}>
            <AppText variant="bodyStrong">{`${partnerName} is live`}</AppText>
            <AppText color="textSecondary" numberOfLines={1} variant="caption">
              {partnerPlace ? placeTitle(partnerPlace.placeLabel) : "Finding them"}
            </AppText>
          </View>
          <View style={styles.liveDot} />
        </View>
      ) : null}

      {ownShare ? (
        <View style={styles.ownLive}>
          <View style={styles.liveRow}>
            <Avatar name={myName} size={40} tone="ink" />
            <View style={styles.rowText}>
              <AppText variant="bodyStrong">{liveUntilCopy(ownShare.endsAt)}</AppText>
              <AppText color="textSecondary" numberOfLines={1} variant="caption">
                {ownPlace ? placeTitle(ownPlace.placeLabel) : "Finding you"}
              </AppText>
            </View>
            <Button
              disabled={isStopping}
              loading={isStopping}
              onPress={() => onStop(ownShare.id)}
              size="sm"
              testID="where-stop"
              title="Stop"
              variant="dangerSoft"
            />
          </View>
          {access === "foreground" || access === "denied" ? (
            <View style={styles.allowRow}>
              <AppText color="textSecondary" style={styles.rowText} variant="caption">
                {access === "foreground"
                  ? "Allow location all the time to stay live when Tara is closed."
                  : "Turn on location to stay live."}
              </AppText>
              {onAllow ? <Button onPress={onAllow} size="sm" title="Allow" variant="secondary" /> : null}
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.shareBlock}>
          <AppText variant="bodyStrong">{`Share live location with ${partnerName}`}</AppText>
          <View style={styles.durations}>
            {SHARE_DURATIONS.map((duration) => (
              <Pressable
                accessibilityLabel={`Share live location for ${duration.label}`}
                accessibilityRole="button"
                disabled={isStarting}
                key={duration.label}
                onPress={() => onStart(duration.minutes)}
                style={({ pressed }) => [
                  styles.duration,
                  pressed ? styles.durationPressed : null,
                  isStarting ? styles.durationDisabled : null,
                ]}
              >
                <AppText style={styles.durationText} variant="label">
                  {duration.label}
                </AppText>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {notes.length > 0 ? (
        <View style={styles.notes}>
          <AppText color="textSecondary" variant="overline">
            Pinned
          </AppText>
          {notes.map((note) => {
            const mine = note.userId === ownUserId;
            const selected = note.id === selectedNoteId;
            const meta = [note.placeLabel ? `Near ${note.placeLabel}` : null, noteTime(note.createdAt)]
              .filter(Boolean)
              .join(" · ");

            return (
              <Pressable
                accessibilityLabel={`${mine ? "You" : partnerName}: ${note.body}, ${meta}`}
                accessibilityRole="button"
                key={note.id}
                onPress={() => onSelectNote(note.id)}
                style={({ pressed }) => [
                  styles.noteRow,
                  selected ? styles.noteRowSelected : null,
                  pressed ? styles.noteRowPressed : null,
                ]}
                testID={`where-note-${note.id}`}
              >
                <Avatar name={mine ? myName : partnerName} size={34} tone={mine ? "ink" : "primary"} />
                <View style={styles.rowText}>
                  <AppText numberOfLines={2} variant="bodyStrong">
                    {note.body}
                  </AppText>
                  <AppText color="textSecondary" numberOfLines={1} variant="caption">
                    {meta}
                  </AppText>
                </View>
                {mine ? (
                  <IconButton
                    accessibilityLabel="Delete note"
                    icon="trash-outline"
                    iconSize={18}
                    onPress={() => onDeleteNote(note.id)}
                    size={36}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.lg,
  },
  composer: {
    gap: spacing.sm,
  },
  suggestions: {
    gap: spacing.sm,
  },
  suggestion: {
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  suggestionPressed: {
    backgroundColor: "#F1D7D1",
  },
  inputRow: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.pill,
    flexDirection: "row",
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: 6,
  },
  input: {
    color: colors.textPrimary,
    flex: 1,
    fontFamily: fontFamilies.medium,
    fontSize: 15,
    minHeight: 40,
    paddingVertical: 0,
  },
  send: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  sendDisabled: {
    opacity: 0.4,
  },
  sendPressed: {
    backgroundColor: colors.primaryPressed,
  },
  liveRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  liveDot: {
    backgroundColor: colors.success,
    borderColor: colors.successSoft,
    borderRadius: 7,
    borderWidth: 3,
    height: 14,
    width: 14,
  },
  ownLive: {
    gap: spacing.sm,
  },
  allowRow: {
    alignItems: "center",
    backgroundColor: colors.infoSoft,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.md,
    padding: spacing.md,
  },
  shareBlock: {
    gap: spacing.sm,
  },
  durations: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  duration: {
    alignItems: "center",
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    borderWidth: 1,
    flex: 1,
    paddingVertical: 10,
  },
  durationPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  durationDisabled: {
    opacity: 0.5,
  },
  durationText: {
    textAlign: "center",
  },
  notes: {
    gap: spacing.xs,
  },
  noteRow: {
    alignItems: "center",
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.md,
    marginHorizontal: -spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  noteRowSelected: {
    backgroundColor: colors.primarySoft,
  },
  noteRowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
});
