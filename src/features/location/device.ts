import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { Alert, Platform } from "react-native";

import { recordLocationPlace } from "@/features/location/api/locationApi";
import {
  LOCATION_SHARE_TASK,
  SHARE_STORAGE_KEY,
  SHARE_UPDATE_DISTANCE_METERS,
  SHARE_UPDATE_INTERVAL_MS,
} from "@/features/location/constants";
import { neighborhoodLabelFromAddress, normalizeCoordinate } from "@/features/location/logic";
import { LocationActionError } from "@/lib/errors/locationErrorMessages";
import { colors } from "@/theme/tokens";

export type LocationAccess = "background" | "foreground" | "denied" | "unavailable";

type StoredShare = {
  shareId: string;
  endsAt: string | null;
};

function storedShareEnded(share: StoredShare): boolean {
  return typeof share.endsAt === "string" && Date.parse(share.endsAt) <= Date.now();
}

let foregroundWatch: Location.LocationSubscription | null = null;

function locationSharingSupported(): boolean {
  return Platform.OS === "ios" || Platform.OS === "android";
}

async function rememberShare(share: StoredShare | null): Promise<void> {
  if (!share) {
    await AsyncStorage.removeItem(SHARE_STORAGE_KEY);
    return;
  }

  await AsyncStorage.setItem(SHARE_STORAGE_KEY, JSON.stringify(share));
}

async function readStoredShare(): Promise<StoredShare | null> {
  const raw = await AsyncStorage.getItem(SHARE_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredShare>;
    if (typeof parsed.shareId !== "string" || (parsed.endsAt !== null && typeof parsed.endsAt !== "string")) {
      return null;
    }

    return { shareId: parsed.shareId, endsAt: parsed.endsAt ?? null };
  } catch {
    return null;
  }
}

async function lookupNeighborhood(latitude: number, longitude: number): Promise<string | null> {
  try {
    const [address] = await Location.reverseGeocodeAsync({ latitude, longitude });
    return neighborhoodLabelFromAddress(address ?? {});
  } catch {
    return null;
  }
}

async function stopBackgroundUpdates(): Promise<void> {
  try {
    const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_SHARE_TASK);
    if (started) {
      await Location.stopLocationUpdatesAsync(LOCATION_SHARE_TASK);
    }
  } catch {
    // Nothing is running, or this binary can't see the task yet.
  }
}

export async function stopDeviceUpdates(): Promise<void> {
  foregroundWatch?.remove();
  foregroundWatch = null;
  await rememberShare(null);
  if (!locationSharingSupported()) {
    return;
  }

  await stopBackgroundUpdates();
}

export async function publishSharedFix(latitude: number, longitude: number): Promise<void> {
  const share = await readStoredShare();
  if (!share || storedShareEnded(share)) {
    await stopDeviceUpdates();
    return;
  }

  const nextLatitude = normalizeCoordinate(latitude, 90);
  const nextLongitude = normalizeCoordinate(longitude, 180);
  if (nextLatitude === null || nextLongitude === null || (nextLatitude === 0 && nextLongitude === 0)) {
    return;
  }

  const placeLabel = await lookupNeighborhood(nextLatitude, nextLongitude);

  try {
    await recordLocationPlace({
      shareId: share.shareId,
      latitude: nextLatitude,
      longitude: nextLongitude,
      placeLabel,
    });
  } catch (error) {
    if (error instanceof LocationActionError && (error.code === "ended" || error.code === "not_found")) {
      await stopDeviceUpdates();
    }
  }
}

export async function refreshSharedFix(): Promise<void> {
  if (!locationSharingSupported()) {
    return;
  }

  const share = await readStoredShare();
  if (!share || storedShareEnded(share)) {
    return;
  }

  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    await publishSharedFix(position.coords.latitude, position.coords.longitude);
  } catch {
    // The next movement, or the next time the app opens, tries again.
  }
}

function updateOptions(endsAt: string | null): Location.LocationTaskOptions {
  const until = endsAt ? new Date(endsAt) : null;
  const clock =
    until && !Number.isNaN(until.getTime())
      ? new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(until)
      : null;

  return {
    accuracy: Location.Accuracy.High,
    activityType: Location.ActivityType.Other,
    deferredUpdatesDistance: SHARE_UPDATE_DISTANCE_METERS,
    deferredUpdatesInterval: SHARE_UPDATE_INTERVAL_MS,
    distanceInterval: SHARE_UPDATE_DISTANCE_METERS,
    foregroundService: {
      notificationBody: clock
        ? `Until ${clock}. Your partner can see you on the map. Open Tara to stop.`
        : "Until you stop. Your partner can see you on the map. Open Tara to stop.",
      notificationColor: colors.primary,
      notificationTitle: "Sharing where you are",
    },
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    timeInterval: SHARE_UPDATE_INTERVAL_MS,
  };
}

async function startForegroundWatch(): Promise<void> {
  if (foregroundWatch) {
    return;
  }

  try {
    foregroundWatch = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        distanceInterval: SHARE_UPDATE_DISTANCE_METERS,
        timeInterval: SHARE_UPDATE_INTERVAL_MS,
      },
      (position) => {
        void publishSharedFix(position.coords.latitude, position.coords.longitude);
      }
    );
  } catch {
    foregroundWatch = null;
  }
}

export async function readLocationAccess(): Promise<LocationAccess> {
  if (!locationSharingSupported()) {
    return "unavailable";
  }

  try {
    const foreground = await Location.getForegroundPermissionsAsync();
    if (foreground.status !== "granted") {
      return "denied";
    }

    const background = await Location.getBackgroundPermissionsAsync();
    return background.status === "granted" ? "background" : "foreground";
  } catch {
    return "unavailable";
  }
}

export type MapSpotAccess = "granted" | "denied" | "undetermined" | "unavailable";

/**
 * Where this phone is, only to center this phone's map. Nothing is shared. It asks for "while using
 * the app" permission at most once (when `ask` is set and the system still lets it ask).
 */
export async function readSpotForMap({ ask }: { ask: boolean }): Promise<{
  access: MapSpotAccess;
  spot: { latitude: number; longitude: number } | null;
}> {
  if (!locationSharingSupported()) {
    return { access: "unavailable", spot: null };
  }

  try {
    let permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== "granted" && ask && permission.canAskAgain) {
      permission = await Location.requestForegroundPermissionsAsync();
    }
    if (permission.status !== "granted") {
      return { access: permission.canAskAgain ? "undetermined" : "denied", spot: null };
    }

    const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
    const position =
      lastKnown ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return {
      access: "granted",
      spot: { latitude: position.coords.latitude, longitude: position.coords.longitude },
    };
  } catch {
    return { access: "unavailable", spot: null };
  }
}

/** A fresh fix after the quick last-known one, so the distance is current. */
export async function readFreshSpotForMap(): Promise<{ latitude: number; longitude: number } | null> {
  if (!locationSharingSupported()) {
    return null;
  }
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      return null;
    }
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch {
    return null;
  }
}

export async function readSpotForNote(): Promise<{
  latitude: number;
  longitude: number;
  placeLabel: string | null;
}> {
  if (!locationSharingSupported()) {
    throw new LocationActionError("unavailable");
  }

  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== "granted") {
    throw new LocationActionError("permission_denied");
  }

  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  const latitude = normalizeCoordinate(position.coords.latitude, 90);
  const longitude = normalizeCoordinate(position.coords.longitude, 180);
  if (latitude === null || longitude === null || (latitude === 0 && longitude === 0)) {
    throw new LocationActionError("invalid_place");
  }

  return { latitude, longitude, placeLabel: await lookupNeighborhood(latitude, longitude) };
}

function confirmLocationDisclosure(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      "Share where you are?",
      "Tara collects your location so your partner can see your current spot, even when the app is closed or not in use. This happens only while a share is on. You can stop anytime. Tara does not keep a route.",
      [
        { text: "Not now", style: "cancel", onPress: () => resolve(false) },
        { text: "Continue", onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}

export async function requestSharePermission(): Promise<LocationAccess> {
  if (!locationSharingSupported()) {
    return "unavailable";
  }

  try {
    const alreadySharingInBackground = await Location.getBackgroundPermissionsAsync();
    if (alreadySharingInBackground.status !== "granted") {
      const accepted = await confirmLocationDisclosure();
      if (!accepted) {
        return "denied";
      }
    }

    const foreground = await Location.requestForegroundPermissionsAsync();
    if (foreground.status !== "granted") {
      return "denied";
    }

    const background = await Location.requestBackgroundPermissionsAsync();
    return background.status === "granted" ? "background" : "foreground";
  } catch {
    return "unavailable";
  }
}

export async function beginDeviceUpdates(share: StoredShare, access: LocationAccess): Promise<void> {
  await rememberShare(share);
  if (!locationSharingSupported() || access === "denied" || access === "unavailable") {
    return;
  }

  if (access === "background") {
    foregroundWatch?.remove();
    foregroundWatch = null;
    try {
      const started = await Location.hasStartedLocationUpdatesAsync(LOCATION_SHARE_TASK);
      if (!started) {
        await Location.startLocationUpdatesAsync(LOCATION_SHARE_TASK, updateOptions(share.endsAt));
      }
    } catch {
      await startForegroundWatch();
    }
  } else {
    await stopBackgroundUpdates();
    await startForegroundWatch();
  }

  await refreshSharedFix();
}

export async function resumeDeviceUpdates(share: StoredShare): Promise<LocationAccess> {
  const access = await readLocationAccess();
  if (access === "background" || access === "foreground") {
    await beginDeviceUpdates(share, access);
  }

  return access;
}
