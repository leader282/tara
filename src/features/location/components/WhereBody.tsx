import { StyleSheet, View } from "react-native";

import { AppText, Button, Card, InlineMessage, OptionCard, SectionHeader } from "@/components/ui";
import { SHARE_DURATIONS, type ShareDurationMinutes } from "@/features/location/constants";
import type { LocationAccess } from "@/features/location/device";
import {
  formatShareClock,
  partnerQuietCopy,
  placeTitle,
  separationCopy,
  shareDisclosure,
  shareUntilPhrase,
} from "@/features/location/logic";
import type { LocationShare } from "@/features/location/types";
import { spacing } from "@/theme/tokens";

type WhereBodyProps = {
  partnerName: string;
  ownShare: LocationShare | null;
  partnerShare: LocationShare | null;
  access: LocationAccess | "unknown";
  notice: string | null;
  isStarting: boolean;
  isStopping: boolean;
  onStart: (minutes: ShareDurationMinutes) => void;
  onStop: (shareId: string) => void;
  onAllow?: () => void;
};

export function WhereBody({
  partnerName,
  ownShare,
  partnerShare,
  access,
  notice,
  isStarting,
  isStopping,
  onStart,
  onStop,
  onAllow,
}: WhereBodyProps) {
  const until = ownShare ? shareUntilPhrase(ownShare.endsAt) : "";
  const partnerUntil = partnerShare
    ? partnerShare.endsAt
      ? `On the map until ${formatShareClock(partnerShare.endsAt)}`
      : "On the map until they stop"
    : undefined;
  const ownLatest = ownShare?.places[0];
  const partnerLatest = partnerShare?.places[0];

  return (
    <View style={styles.stack} testID="where-screen">
      <View style={styles.section}>
        <SectionHeader
          description="Off until you turn it on. Your partner's choice doesn't turn yours on."
          title="You"
        />
        {ownShare ? (
          <Card padding="lg" style={styles.card}>
            <AppText variant="body">{shareDisclosure(partnerName, until)}</AppText>
            <AppText color="textSecondary" variant="caption">
              Only you can stop it, and stopping deletes what was shared.
            </AppText>
            {access === "foreground" ? (
              <InlineMessage
                message="This updates while Tara is open. Allow location all the time to keep sharing when you leave."
                tone="info"
              />
            ) : null}
            {access === "denied" ? (
              <>
                <InlineMessage
                  message="Location access is off, so this isn't updating. You can allow it and the share keeps going."
                  tone="warning"
                />
                {onAllow ? (
                  <Button onPress={onAllow} title="Allow location" variant="secondary" />
                ) : null}
              </>
            ) : null}
            {ownLatest ? (
              <AppText variant="label">{placeTitle(ownLatest.placeLabel)}</AppText>
            ) : (
              <AppText color="textSecondary" variant="body">
                Looking for you on the map.
              </AppText>
            )}
            <Button
              disabled={isStopping}
              loading={isStopping}
              onPress={() => onStop(ownShare.id)}
              testID="where-stop"
              title="Stop sharing"
              variant="dangerSoft"
            />
          </Card>
        ) : (
          <View style={styles.choices}>
            <AppText color="textSecondary" variant="body">
              {`${partnerName} will see you on the map until the time you pick. Not the path you took.`}
            </AppText>
            {SHARE_DURATIONS.map((duration) => (
              <OptionCard
                accessibilityLabel={`Share where you are for ${duration.label}`}
                description={duration.description}
                disabled={isStarting}
                key={duration.label}
                label={duration.label}
                onPress={() => onStart(duration.minutes)}
                selected={false}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader description={partnerUntil} title={partnerName} />
        {partnerShare ? (
          <Card padding="lg" style={styles.card}>
            {ownLatest && partnerLatest ? (
              <AppText variant="label">{separationCopy(ownLatest, partnerLatest)}</AppText>
            ) : null}
            {partnerLatest ? (
              <AppText color="textSecondary" variant="body">
                {placeTitle(partnerLatest.placeLabel)}
              </AppText>
            ) : (
              <AppText color="textSecondary" variant="body">
                Waiting for their first place.
              </AppText>
            )}
          </Card>
        ) : (
          <Card padding="lg">
            <AppText color="textSecondary" variant="body">
              {partnerQuietCopy(partnerName)}
            </AppText>
          </Card>
        )}
      </View>

      {notice ? <InlineMessage message={notice} tone="danger" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  choices: {
    gap: spacing.sm,
  },
});
