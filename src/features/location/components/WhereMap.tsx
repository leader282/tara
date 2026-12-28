import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type LatLng, type Region } from "react-native-maps";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, Avatar, IconButton } from "@/components/ui";
import {
  NoteDot,
  NotePin,
  PERSON_PIN_ANCHOR,
  PersonPin,
  type PinTone,
} from "@/features/location/components/MapPins";
import { apartCopy, noteTime } from "@/features/location/logic";
import type { LocationNote } from "@/features/location/types";
import { colors, radii, spacing } from "@/theme/tokens";

const STREET_DELTA = 0.01;
const AREA_DELTA = 0.06;
const RECENT_NOTE_MS = 24 * 60 * 60 * 1000;

const EMPTY_REGION: Region = {
  latitude: 22,
  longitude: 79,
  latitudeDelta: 30,
  longitudeDelta: 30,
};

// A quiet Google map: warm ground, paper roads, Tara's water and parks.
const TARA_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#F6F1EC" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6F6059" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#FAF6F3" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#E7DAD3" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#F4EDE8" }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ saturation: -70 }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#E3F2EA" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#E7DAD3" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#FFF8F5" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#E7EEF8" }] },
];

// Fits every point with room for pin height and bubble width. mapPadding keeps the region clear
// of the top chip and the sheet.
function regionAround(points: LatLng[]): Region {
  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);

  return {
    latitude: (minLatitude + maxLatitude) / 2 + (maxLatitude - minLatitude) * 0.12,
    longitude: (minLongitude + maxLongitude) / 2,
    latitudeDelta: Math.max(STREET_DELTA, (maxLatitude - minLatitude) * 1.9),
    longitudeDelta: Math.max(STREET_DELTA, (maxLongitude - minLongitude) * 1.9),
  };
}

export type MapPerson = {
  name: string;
  spot: LatLng | null;
};

type WhereMapProps = {
  me: MapPerson;
  partner: MapPerson;
  ownUserId: string | null;
  notes: LocationNote[];
  selectedNoteId: string | null;
  onSelectNote: (noteId: string | null) => void;
  bottomInset: number;
  /** This phone's own spot, never shared; used to center the map when you aren't live. */
  localSpot?: LatLng | null;
  /** A short line for the top chip when it can say more than who is live, like a distance. */
  statusOverride?: string | null;
  halfway?: LatLng | null;
};

// Android snapshots a marker view and does not redraw it for style changes, so a marker is
// remounted (keyed by contentKey) whenever it should look different, then frozen once drawn.
function SnapshotMarker(props: {
  coordinate: LatLng;
  anchor: { x: number; y: number };
  contentKey: string;
  zIndex?: number;
  onPress?: () => void;
  children: ReactNode;
}) {
  return <FreezingMarker key={props.contentKey} {...props} />;
}

function FreezingMarker({
  coordinate,
  anchor,
  zIndex,
  onPress,
  children,
}: {
  coordinate: LatLng;
  anchor: { x: number; y: number };
  contentKey: string;
  zIndex?: number;
  onPress?: () => void;
  children: ReactNode;
}) {
  const [tracking, setTracking] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setTracking(false), 1200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Marker
      anchor={anchor}
      coordinate={coordinate}
      onPress={onPress}
      tracksViewChanges={tracking}
      zIndex={zIndex}
    >
      {children}
    </Marker>
  );
}

export function WhereMap({
  me,
  partner,
  ownUserId,
  notes,
  selectedNoteId,
  onSelectNote,
  bottomInset,
  localSpot = null,
  statusOverride = null,
  halfway = null,
}: WhereMapProps) {
  const mapRef = useRef<MapView>(null);
  const followRef = useRef(true);
  const insets = useSafeAreaInsets();
  const [now] = useState(() => Date.now());
  const [mapReady, setMapReady] = useState(false);

  const bubbleNoteIds = useMemo(() => {
    const ids = new Set<string>();
    const seen = new Set<string>();
    for (const note of notes) {
      if (!seen.has(note.userId) && now - Date.parse(note.createdAt) < RECENT_NOTE_MS) {
        ids.add(note.id);
      }
      seen.add(note.userId);
    }
    if (selectedNoteId) {
      ids.add(selectedNoteId);
    }
    return ids;
  }, [notes, now, selectedNoteId]);

  const framePoints = useMemo(() => {
    const points: LatLng[] = [];
    const mine = me.spot ?? localSpot;
    if (mine) {
      points.push(mine);
    }
    if (partner.spot) {
      points.push(partner.spot);
    }
    for (const note of notes) {
      if (bubbleNoteIds.has(note.id)) {
        points.push({ latitude: note.latitude, longitude: note.longitude });
      }
    }
    if (halfway) {
      points.push(halfway);
    }
    return points;
  }, [bubbleNoteIds, halfway, localSpot, me.spot, notes, partner.spot]);

  const frame = useCallback(
    (animated: boolean) => {
      const map = mapRef.current;
      if (!map || !mapReady || framePoints.length === 0) {
        return;
      }

      const onlyThisPhone = framePoints.length === 1 && !me.spot && localSpot !== null;
      map.animateToRegion(
        onlyThisPhone
          ? { ...framePoints[0], latitudeDelta: AREA_DELTA, longitudeDelta: AREA_DELTA }
          : regionAround(framePoints),
        animated ? 450 : 0
      );
    },
    [framePoints, localSpot, mapReady, me.spot]
  );

  const frameKey = framePoints.map((point) => `${point.latitude},${point.longitude}`).join("|");
  useEffect(() => {
    if (followRef.current && !selectedNoteId) {
      frame(true);
    }
  }, [frame, frameKey, selectedNoteId]);

  const selectedNote = notes.find((note) => note.id === selectedNoteId) ?? null;
  useEffect(() => {
    if (!selectedNote) {
      return;
    }

    followRef.current = false;
    mapRef.current?.animateCamera(
      { center: { latitude: selectedNote.latitude, longitude: selectedNote.longitude }, zoom: 16.5 },
      { duration: 450 }
    );
  }, [selectedNote]);

  const recenter = () => {
    followRef.current = true;
    onSelectNote(null);
    frame(true);
  };

  const toneFor = (userId: string): PinTone => (userId === ownUserId ? "own" : "partner");
  const mine = me.spot ?? localSpot;
  const both = mine && partner.spot ? { from: mine, to: partner.spot } : null;

  let status: string | null = null;
  if (statusOverride) {
    status = statusOverride;
  } else if (both) {
    status = apartCopy(both.from, both.to);
  } else if (partner.spot) {
    status = `${partner.name} is live`;
  } else if (me.spot) {
    status = "You're live";
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <MapView
        customMapStyle={TARA_MAP_STYLE}
        initialRegion={
          framePoints[0]
            ? { ...framePoints[0], latitudeDelta: STREET_DELTA, longitudeDelta: STREET_DELTA }
            : EMPTY_REGION
        }
        // react-native-maps on Android crashes if padding changes before the map exists.
        mapPadding={mapReady ? { top: insets.top + 64, right: 0, bottom: bottomInset, left: 0 } : undefined}
        onMapReady={() => setMapReady(true)}
        onPanDrag={() => {
          followRef.current = false;
        }}
        onPress={() => onSelectNote(null)}
        provider={PROVIDER_GOOGLE}
        ref={mapRef}
        rotateEnabled={false}
        showsCompass={false}
        showsMyLocationButton={false}
        showsPointsOfInterests
        showsUserLocation={!me.spot && localSpot !== null}
        style={StyleSheet.absoluteFill}
        toolbarEnabled={false}
      >
        {both ? (
          <Polyline
            coordinates={[both.from, both.to]}
            geodesic
            lineDashPattern={[10, 10]}
            strokeColor="rgba(184, 82, 74, 0.55)"
            strokeWidth={3}
          />
        ) : null}

        {notes.map((note) => {
          const tone = toneFor(note.userId);
          const coordinate = { latitude: note.latitude, longitude: note.longitude };
          const select = () => onSelectNote(note.id);

          if (!bubbleNoteIds.has(note.id)) {
            return (
              <SnapshotMarker
                anchor={{ x: 0.5, y: 0.5 }}
                contentKey={tone}
                coordinate={coordinate}
                key={note.id}
                onPress={select}
                zIndex={1}
              >
                <NoteDot tone={tone} />
              </SnapshotMarker>
            );
          }

          const selected = note.id === selectedNoteId;
          const time = noteTime(note.createdAt);
          return (
            <SnapshotMarker
              anchor={{ x: 0.5, y: 1 }}
              contentKey={`${tone}:${selected}:${time}:${note.body}`}
              coordinate={coordinate}
              key={note.id}
              onPress={select}
              zIndex={selected ? 30 : 10}
            >
              <NotePin body={note.body} selected={selected} time={time} tone={tone} />
            </SnapshotMarker>
          );
        })}

        {halfway ? (
          <SnapshotMarker anchor={{ x: 0.5, y: 0.5 }} contentKey="halfway" coordinate={halfway} zIndex={25}>
            <View style={styles.halfway} testID="where-halfway-marker">
              <AppText color="textInverse" variant="label">
                Halfway
              </AppText>
            </View>
          </SnapshotMarker>
        ) : null}

        {partner.spot ? (
          <SnapshotMarker
            anchor={PERSON_PIN_ANCHOR}
            contentKey={`partner:${partner.name}`}
            coordinate={partner.spot}
            zIndex={20}
          >
            <PersonPin name={partner.name} tone="partner" />
          </SnapshotMarker>
        ) : null}

        {me.spot ? (
          <SnapshotMarker
            anchor={PERSON_PIN_ANCHOR}
            contentKey={`own:${me.name}`}
            coordinate={me.spot}
            zIndex={21}
          >
            <PersonPin name={me.name} tone="own" />
          </SnapshotMarker>
        ) : null}
      </MapView>

      <View pointerEvents="box-none" style={[styles.topBar, { top: insets.top + spacing.sm }]}>
        <View style={styles.coupleChip}>
          <View style={styles.faces}>
            <Avatar name={me.name} ring size={30} tone="ink" />
            <Avatar name={partner.name} ring size={30} style={styles.secondFace} tone="primary" />
          </View>
          <AppText numberOfLines={1} style={styles.chipText} variant="label">
            {status ?? `You & ${partner.name}`}
          </AppText>
          {me.spot || partner.spot ? <View style={styles.liveDot} /> : null}
        </View>
        {framePoints.length > 0 ? (
          <IconButton
            accessibilityLabel="Show both of you"
            icon="scan-outline"
            onPress={recenter}
            size={44}
            style={styles.recenter}
            testID="where-recenter"
            variant="surface"
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    left: spacing.lg,
    position: "absolute",
    right: spacing.lg,
  },
  coupleChip: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    boxShadow: "0px 6px 18px rgba(51, 30, 22, 0.12)",
    flexDirection: "row",
    flexShrink: 1,
    gap: spacing.sm,
    paddingLeft: 6,
    paddingRight: spacing.lg,
    paddingVertical: 6,
  },
  faces: {
    flexDirection: "row",
  },
  secondFace: {
    marginLeft: -10,
  },
  chipText: {
    flexShrink: 1,
  },
  liveDot: {
    backgroundColor: colors.success,
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  halfway: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  recenter: {
    boxShadow: "0px 6px 18px rgba(51, 30, 22, 0.12)",
    marginLeft: "auto",
  },
});
