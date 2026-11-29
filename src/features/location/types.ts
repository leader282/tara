import type { ShareDurationMinutes } from "@/features/location/constants";

export type LocationPlace = {
  id: string;
  latitude: number;
  longitude: number;
  placeLabel: string | null;
  arrivedAt: string;
};

export type LocationShare = {
  id: string;
  coupleId: string;
  userId: string;
  startedAt: string;
  endsAt: string | null;
  places: LocationPlace[];
};

export type LocationNote = {
  id: string;
  userId: string;
  body: string;
  latitude: number;
  longitude: number;
  placeLabel: string | null;
  createdAt: string;
};

export type StartLocationShareResult = {
  shareId: string;
  endsAt: string | null;
};

export type { ShareDurationMinutes };
