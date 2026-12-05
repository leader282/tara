import type { LocationShare } from "@/features/location/types";

const LABEL_PATTERN = /^[\p{L}\s.'-]+$/u;

export function normalizeCoordinate(value: number, maxAbs: number): number | null {
  if (!Number.isFinite(value) || Math.abs(value) > maxAbs) {
    return null;
  }

  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return rounded === 0 ? 0 : rounded;
}

export function cleanPlaceLabel(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const collapsed = value.trim().replace(/\s+/g, " ");
  if (!collapsed || collapsed.length > 40 || /[0-9]/.test(collapsed) || !LABEL_PATTERN.test(collapsed)) {
    return null;
  }

  return collapsed;
}

export function neighborhoodLabelFromAddress(address: {
  district?: string | null;
  city?: string | null;
  subregion?: string | null;
  region?: string | null;
}): string | null {
  for (const candidate of [address.district, address.city, address.subregion, address.region]) {
    const cleaned = cleanPlaceLabel(candidate);
    if (cleaned) {
      return cleaned;
    }
  }

  return null;
}

export function isShareLive(share: Pick<LocationShare, "endsAt">, now = Date.now()): boolean {
  if (!share.endsAt) {
    return true;
  }

  const endsAt = Date.parse(share.endsAt);
  return Number.isFinite(endsAt) && endsAt > now;
}

export function formatShareClock(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  if (date.toDateString() === now.toDateString()) {
    return clock;
  }

  const day = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
  return `${day}, ${clock}`;
}

export function placeTitle(label: string | null): string {
  return label ? `Near ${label}` : "On the map";
}

export function liveUntilCopy(endsAt: string | null, now = new Date()): string {
  return endsAt ? `Live until ${formatShareClock(endsAt, now)}` : "Live until you stop";
}

export function noteTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(date);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  if (date.getTime() >= startOfToday) {
    return clock;
  }
  if (date.getTime() >= startOfToday - dayMs) {
    return `Yesterday, ${clock}`;
  }

  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(date);
  return `${weekday}, ${clock}`;
}

function haversineKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number }
): number {
  const earthRadiusKm = 6371;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) * Math.cos(toLatitude) * Math.sin(longitudeDelta / 2) ** 2;

  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function distanceKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number }
): number {
  return haversineKm(from, to);
}

export function apartCopy(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number }
): string {
  const kilometers = haversineKm(from, to);
  if (!Number.isFinite(kilometers)) {
    return "";
  }
  if (kilometers < 0.15) {
    return "Together";
  }
  if (kilometers < 1) {
    return `${Math.round((kilometers * 1000) / 50) * 50} m apart`;
  }
  if (kilometers < 10) {
    return `${kilometers.toFixed(1)} km apart`;
  }

  return `${Math.round(kilometers).toLocaleString("en-US")} km apart`;
}

type Spot = { latitude: number; longitude: number };

/** The point halfway along the shortest path over the globe. */
export function midpointOf(from: Spot, to: Spot): Spot {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const toDegrees = (radians: number) => (radians * 180) / Math.PI;
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const fromLongitude = toRadians(from.longitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const bx = Math.cos(toLatitude) * Math.cos(longitudeDelta);
  const by = Math.cos(toLatitude) * Math.sin(longitudeDelta);
  const latitude = Math.atan2(
    Math.sin(fromLatitude) + Math.sin(toLatitude),
    Math.sqrt((Math.cos(fromLatitude) + bx) ** 2 + by ** 2)
  );
  const longitude = fromLongitude + Math.atan2(by, Math.cos(fromLatitude) + bx);
  return {
    latitude: Math.round(toDegrees(latitude) * 1_000_000) / 1_000_000,
    longitude: Math.round((((toDegrees(longitude) + 540) % 360) - 180) * 1_000_000) / 1_000_000,
  };
}

export type TravelMode = "walk" | "drive" | "flight";

// Straight-line distance understates the road, so road trips are stretched a little. These are
// rough on purpose and are always labelled as rough.
const ROAD_FACTOR = 1.3;
const WALK_KMH = 4.8;
const DRIVE_KMH = 45;
const FLIGHT_KMH = 750;
const FLIGHT_OVERHEAD_MINUTES = 150;

/** One or two rough ways to get from one of you to the other, quickest first for the distance. */
export function travelEstimates(kilometers: number): { mode: TravelMode; minutes: number }[] {
  if (!Number.isFinite(kilometers) || kilometers < 0.15) {
    return [];
  }

  const walk = { mode: "walk" as const, minutes: Math.round(((kilometers * ROAD_FACTOR) / WALK_KMH) * 60) };
  const drive = { mode: "drive" as const, minutes: Math.round(((kilometers * ROAD_FACTOR) / DRIVE_KMH) * 60) + 5 };
  const flight = { mode: "flight" as const, minutes: Math.round((kilometers / FLIGHT_KMH) * 60) + FLIGHT_OVERHEAD_MINUTES };

  if (kilometers < 3) {
    return [walk, drive];
  }
  if (kilometers < 400) {
    return [drive];
  }
  if (kilometers < 900) {
    return [drive, flight];
  }
  return [flight];
}

export function formatTravelMinutes(minutes: number): string {
  if (minutes < 60) {
    return `${Math.max(1, minutes)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = Math.round((minutes % 60) / 5) * 5;
  if (hours >= 24) {
    const days = Math.round(hours / 24);
    return `${days} ${days === 1 ? "day" : "days"}`;
  }
  return rest === 0 || rest === 60 ? `${rest === 60 ? hours + 1 : hours} h` : `${hours} h ${rest} min`;
}

export function directionsUrl(to: Spot, platform: "ios" | "android" | "web"): string {
  const destination = `${to.latitude},${to.longitude}`;
  return platform === "ios"
    ? `maps://?daddr=${destination}`
    : `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
}

/** A search for somewhere to meet around a point, in the phone's maps app. */
export function meetupSearchUrl(around: Spot, platform: "ios" | "android" | "web", query = "cafe"): string {
  const point = `${around.latitude},${around.longitude}`;
  return platform === "ios"
    ? `maps://?q=${encodeURIComponent(query)}&sll=${point}&z=14`
    : `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${point},14z`;
}
