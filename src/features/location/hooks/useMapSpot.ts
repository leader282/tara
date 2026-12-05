import { useCallback, useEffect, useState } from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { readFreshSpotForMap, readSpotForMap, type MapSpotAccess } from "@/features/location/device";

const ASKED_KEY = "tara.location.askedForMap";

type MapSpot = { latitude: number; longitude: number };

/**
 * This phone's spot, only for centering its own map and working out the distance on this phone.
 * The first time the map opens it asks for location once; after that it never prompts on its own.
 */
export function useMapSpot() {
  const [access, setAccess] = useState<MapSpotAccess | "checking">("checking");
  const [spot, setSpot] = useState<MapSpot | null>(null);

  const load = useCallback(async (ask: boolean) => {
    const result = await readSpotForMap({ ask });
    setAccess(result.access);
    if (result.spot) {
      setSpot(result.spot);
      const fresh = await readFreshSpotForMap();
      if (fresh) {
        setSpot(fresh);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const asked = (await AsyncStorage.getItem(ASKED_KEY)) === "1";
      if (cancelled) {
        return;
      }
      if (!asked) {
        await AsyncStorage.setItem(ASKED_KEY, "1");
      }
      await load(!asked);
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  /** For an explicit tap, like "Show where I am". */
  const request = useCallback(() => load(true), [load]);

  return { access, spot, request };
}
