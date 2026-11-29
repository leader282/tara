import { useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from "react-native-maps";

import { AppText } from "@/components/ui";
import type { LocationShare } from "@/features/location/types";
import { colors, radii, shadows } from "@/theme/tokens";

const STREET_DELTA = 0.012;

const EMPTY_REGION: Region = {
  latitude: 20,
  longitude: 0,
  latitudeDelta: 40,
  longitudeDelta: 40,
};

// A quiet Google map: warm ground, paper roads, Tara's water and parks.
const TARA_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#F6F1EC" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6F6059" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#FAF6F3" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#E7DAD3" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#F4EDE8" }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ saturation: -70 }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#E3F2EA" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#E7DAD3" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#FFF8F5" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#E7EEF8" }] },
];

type MapPoint = {
  id: string;
  latitude: number;
  longitude: number;
  title: string;
  tone: "own" | "partner";
};

function latestPoint(share: LocationShare | null, title: string, tone: MapPoint["tone"]): MapPoint | null {
  const place = share?.places[0];
  if (!place) {
    return null;
  }

  return {
    id: share.id,
    latitude: place.latitude,
    longitude: place.longitude,
    title,
    tone,
  };
}

function PersonPuck({ tone }: { tone: MapPoint["tone"] }) {
  const ink = tone === "own";

  return (
    <View style={styles.puckWrap}>
      <View style={[styles.halo, ink ? styles.haloOwn : styles.haloPartner]} />
      <View style={[styles.puck, ink ? styles.puckOwn : styles.puckPartner]}>
        <View style={styles.puckCore} />
      </View>
    </View>
  );
}

type WhereMapProps = {
  partnerName: string;
  ownShare: LocationShare | null;
  partnerShare: LocationShare | null;
};

export function WhereMap({ partnerName, ownShare, partnerShare }: WhereMapProps) {
  const mapRef = useRef<MapView>(null);
  const points = useMemo(
    () =>
      [
        latestPoint(partnerShare, partnerName, "partner"),
        latestPoint(ownShare, "You", "own"),
      ].filter((point): point is MapPoint => point !== null),
    [ownShare, partnerName, partnerShare]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!map || points.length === 0) {
      return;
    }

    if (points.length === 1) {
      const [point] = points;
      map.animateToRegion(
        {
          latitude: point.latitude,
          longitude: point.longitude,
          latitudeDelta: STREET_DELTA,
          longitudeDelta: STREET_DELTA,
        },
        450
      );
      return;
    }

    map.fitToCoordinates(
      points.map((point) => ({ latitude: point.latitude, longitude: point.longitude })),
      {
        edgePadding: { top: 72, right: 56, bottom: 48, left: 56 },
        animated: true,
      }
    );
  }, [points]);

  return (
    <View style={styles.fill}>
      <MapView
        customMapStyle={TARA_MAP_STYLE}
        initialRegion={
          points[0]
            ? {
                latitude: points[0].latitude,
                longitude: points[0].longitude,
                latitudeDelta: STREET_DELTA,
                longitudeDelta: STREET_DELTA,
              }
            : EMPTY_REGION
        }
        mapPadding={{ top: 12, right: 12, bottom: 12, left: 12 }}
        provider={PROVIDER_GOOGLE}
        ref={mapRef}
        rotateEnabled
        showsCompass={false}
        showsMyLocationButton={false}
        showsPointsOfInterests
        showsUserLocation={false}
        style={styles.fill}
        toolbarEnabled={false}
      >
        {points.map((point) => (
          <Marker
            anchor={{ x: 0.5, y: 0.5 }}
            coordinate={{ latitude: point.latitude, longitude: point.longitude }}
            key={point.id}
            title={point.title}
            tracksViewChanges={false}
          >
            <PersonPuck tone={point.tone} />
          </Marker>
        ))}
      </MapView>
      {points.length === 0 ? (
        <View pointerEvents="none" style={styles.empty}>
          <AppText color="textSecondary" variant="caption">
            The map fills in when someone is sharing.
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  empty: {
    alignSelf: "center",
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: "absolute",
    top: 16,
    ...shadows.card,
  },
  puckWrap: {
    alignItems: "center",
    height: 54,
    justifyContent: "center",
    width: 54,
  },
  halo: {
    borderRadius: radii.pill,
    height: 46,
    position: "absolute",
    width: 46,
  },
  haloPartner: {
    backgroundColor: "rgba(184, 82, 74, 0.22)",
  },
  haloOwn: {
    backgroundColor: "rgba(59, 42, 69, 0.18)",
  },
  puck: {
    alignItems: "center",
    borderColor: colors.surface,
    borderRadius: radii.pill,
    borderWidth: 3,
    height: 22,
    justifyContent: "center",
    width: 22,
  },
  puckPartner: {
    backgroundColor: colors.primary,
  },
  puckOwn: {
    backgroundColor: colors.ink,
  },
  puckCore: {
    backgroundColor: colors.surface,
    borderRadius: radii.pill,
    height: 6,
    width: 6,
  },
});
