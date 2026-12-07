import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { AppText, Button, Icon, type IconName } from "@/components/ui";
import type { MapSpotAccess } from "@/features/location/device";
import {
  apartCopy,
  distanceKm,
  formatTravelMinutes,
  noteTime,
  travelEstimates,
  type TravelMode,
} from "@/features/location/logic";
import { describeTimeDifference, formatTimeInTimeZone, isValidTimeZone } from "@/lib/dates/timezone";
import { colors, radii, spacing } from "@/theme/tokens";

type Spot = { latitude: number; longitude: number };

export type PartnerSpot = { spot: Spot; source: "live" } | { spot: Spot; source: "note"; at: string };

type BetweenUsCardProps = {
  partnerName: string;
  mySpot: Spot | null;
  partnerSpot: PartnerSpot | null;
  partnerTimeZone: string | null;
  mapAccess: MapSpotAccess | "checking";
  halfwayShown: boolean;
  onRequestLocation: () => void;
  onDirections: () => void;
  onToggleHalfway: () => void;
  onFindHalfway: () => void;
};

const TRAVEL_ICONS: Record<TravelMode, IconName> = {
  walk: "walk-outline",
  drive: "car-outline",
  flight: "airplane-outline",
};

function TheirTime({ partnerName, timeZone }: { partnerName: string; timeZone: string | null }) {
  const [now] = useState(() => new Date());
  if (!timeZone || !isValidTimeZone(timeZone)) {
    return null;
  }

  return (
    <View style={styles.row} testID="where-their-time">
      <Icon color="textSecondary" name="time-outline" size={16} />
      <AppText color="textSecondary" variant="caption">
        {`${formatTimeInTimeZone(now, timeZone)} for ${partnerName} · ${describeTimeDifference(timeZone, now)}`}
      </AppText>
    </View>
  );
}

export function BetweenUsCard({
  partnerName,
  mySpot,
  partnerSpot,
  partnerTimeZone,
  mapAccess,
  halfwayShown,
  onRequestLocation,
  onDirections,
  onToggleHalfway,
  onFindHalfway,
}: BetweenUsCardProps) {
  if (!partnerSpot) {
    return (
      <View style={styles.card} testID="where-between-us">
        <AppText variant="bodyStrong">{`How far from ${partnerName}`}</AppText>
        <AppText color="textSecondary" variant="caption">
          {`When ${partnerName} goes live or pins a note, you'll see how far apart you are.`}
        </AppText>
        <TheirTime partnerName={partnerName} timeZone={partnerTimeZone} />
      </View>
    );
  }

  const basis =
    partnerSpot.source === "live"
      ? `${partnerName} is live`
      : `From ${partnerName}'s note, ${noteTime(partnerSpot.at)}`;

  if (!mySpot) {
    const denied = mapAccess === "denied";
    return (
      <View style={styles.card} testID="where-between-us">
        <AppText variant="bodyStrong">{`How far from ${partnerName}`}</AppText>
        <AppText color="textSecondary" variant="caption">
          {denied
            ? "Location is off for Tara. Turn it on in Settings to see the distance. Only this phone sees it."
            : "Let Tara find you to see the distance. Only this phone sees it; nothing is shared."}
        </AppText>
        {mapAccess === "checking" || mapAccess === "unavailable" ? null : (
          <Button
            icon="locate-outline"
            onPress={onRequestLocation}
            size="sm"
            testID="where-find-me"
            title={denied ? "Open Settings" : "Find me"}
            variant="secondary"
          />
        )}
        <TheirTime partnerName={partnerName} timeZone={partnerTimeZone} />
      </View>
    );
  }

  const kilometers = distanceKm(mySpot, partnerSpot.spot);
  const together = kilometers < 0.15;
  const estimates = travelEstimates(kilometers);

  return (
    <View style={styles.card} testID="where-between-us">
      <View style={styles.headline}>
        <AppText style={styles.distance} testID="where-distance" variant="headline">
          {apartCopy(mySpot, partnerSpot.spot)}
        </AppText>
        <AppText color="textSecondary" variant="caption">
          {basis}
        </AppText>
      </View>

      {estimates.length > 0 ? (
        <View style={styles.travel} testID="where-travel">
          {estimates.map((estimate) => (
            <View key={estimate.mode} style={styles.travelChip}>
              <Icon color="primaryStrong" name={TRAVEL_ICONS[estimate.mode]} size={16} />
              <AppText color="primaryStrong" variant="label">
                {`≈ ${formatTravelMinutes(estimate.minutes)}`}
              </AppText>
            </View>
          ))}
          <AppText color="textTertiary" style={styles.rough} variant="caption">
            rough guess
          </AppText>
        </View>
      ) : null}

      <TheirTime partnerName={partnerName} timeZone={partnerTimeZone} />

      {together ? null : (
        <View style={styles.actions}>
          <Button
            icon="navigate-outline"
            onPress={onDirections}
            size="sm"
            testID="where-directions"
            title="Directions"
            variant="secondary"
          />
          <Button
            icon={halfwayShown ? "close-outline" : "git-merge-outline"}
            onPress={onToggleHalfway}
            size="sm"
            testID="where-halfway"
            title={halfwayShown ? "Hide halfway" : "Meet halfway"}
            variant="outline"
          />
          {halfwayShown ? (
            <Button
              icon="cafe-outline"
              onPress={onFindHalfway}
              size="sm"
              testID="where-halfway-cafes"
              title="Cafés there"
              variant="ghost"
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.lg,
    gap: spacing.sm,
    marginBottom: spacing.lg,
    padding: spacing.lg,
  },
  headline: {
    gap: 2,
  },
  distance: {
    color: colors.textPrimary,
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
  },
  travel: {
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  travelChip: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  rough: {
    marginLeft: 2,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
});
