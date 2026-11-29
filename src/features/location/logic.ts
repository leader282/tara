import type { LocationPlace, LocationShare } from "@/features/location/types";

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

export function shareUntilPhrase(endsAt: string | null, now = new Date()): string {
  if (!endsAt) {
    return "you stop";
  }

  return formatShareClock(endsAt, now);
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
  return label ? `Near ${label}` : "A new place";
}

export function shareDisclosure(partnerName: string, untilLabel: string): string {
  return `${partnerName} can see where you are on the map until ${untilLabel}. Not the path you took.`;
}

export function partnerQuietCopy(partnerName: string): string {
  return `${partnerName} isn't sharing where they are.`;
}

function haversineKm(from: LocationPlace, to: LocationPlace): number {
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

export function separationCopy(from: LocationPlace, to: LocationPlace): string {
  const kilometers = haversineKm(from, to);
  if (!Number.isFinite(kilometers) || kilometers < 2) {
    return "In the same neighborhood";
  }

  const rounded = kilometers >= 50 ? Math.round(kilometers / 10) * 10 : Math.round(kilometers);
  return `About ${rounded.toLocaleString("en-US")} km apart`;
}
