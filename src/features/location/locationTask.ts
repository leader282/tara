import * as TaskManager from "expo-task-manager";

import { LOCATION_SHARE_TASK } from "@/features/location/constants";
import { publishSharedFix } from "@/features/location/device";

type LocationTaskPayload = {
  locations?: { coords: { latitude: number; longitude: number } }[];
};

// Registered at app startup so a share can keep updating after Tara leaves the foreground.
// The task no-ops unless this phone has a share of its own in progress.
if (!TaskManager.isTaskDefined(LOCATION_SHARE_TASK)) {
  TaskManager.defineTask(LOCATION_SHARE_TASK, async ({ data, error }) => {
    if (error) {
      return;
    }

    const locations = (data as LocationTaskPayload | null)?.locations;
    const latest = locations?.[locations.length - 1];
    if (!latest) {
      return;
    }

    await publishSharedFix(latest.coords.latitude, latest.coords.longitude);
  });
}
