import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, InlineMessage, TextField } from "@/components/ui";
import { SongCard } from "@/features/music/components/SongCard";
import { useSongPreview } from "@/features/music/hooks/useMusicActions";
import type { SongPreview } from "@/features/music/types";
import { spacing } from "@/theme/tokens";

const NOTE_MAX = 140;

type SongPickerProps = {
  submitLabel: string;
  withNote?: boolean;
  isSubmitting?: boolean;
  submitError?: string | null;
  onSubmit: (song: SongPreview, note: string | null) => void;
  onCancel?: () => void;
};

export function SongPicker({
  submitLabel,
  withNote = false,
  isSubmitting = false,
  submitError,
  onSubmit,
  onCancel,
}: SongPickerProps) {
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const preview = useSongPreview();
  const song = preview.data ?? null;

  const find = () => {
    if (link.trim()) {
      preview.mutate(link);
    }
  };

  return (
    <View style={styles.picker} testID="song-picker">
      <TextField
        autoCapitalize="none"
        autoCorrect={false}
        helperText="In YouTube, tap Share, then Copy link."
        keyboardType="url"
        label="YouTube link"
        leftIcon="logo-youtube"
        onChangeText={(next) => {
          setLink(next);
          if (preview.data || preview.error) {
            preview.reset();
          }
        }}
        onSubmitEditing={find}
        placeholder="https://youtu.be/..."
        returnKeyType="search"
        testID="song-link-input"
        value={link}
      />
      {preview.friendlyError ? <InlineMessage message={preview.friendlyError} tone="warning" /> : null}

      {song ? (
        <>
          <SongCard channel={song.channel} eyebrow="Found it" testID="song-preview" title={song.title} videoId={song.videoId} />
          {withNote ? (
            <TextField
              label="A note (optional)"
              maxLength={NOTE_MAX}
              onChangeText={setNote}
              placeholder="This one reminds me of you"
              showCount
              testID="song-note-input"
              value={note}
            />
          ) : null}
          {submitError ? <InlineMessage message={submitError} tone="warning" /> : null}
          <Button
            icon="musical-notes"
            loading={isSubmitting}
            onPress={() => onSubmit(song, note.trim() || null)}
            testID="song-submit"
            title={submitLabel}
          />
        </>
      ) : (
        <Button
          disabled={!link.trim()}
          icon="search"
          loading={preview.isPending}
          onPress={find}
          testID="song-find"
          title="Find song"
          variant="secondary"
        />
      )}
      {onCancel ? <Button onPress={onCancel} size="sm" title="Cancel" variant="ghost" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: {
    gap: spacing.md,
  },
});
