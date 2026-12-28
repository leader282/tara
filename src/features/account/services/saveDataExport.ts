import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";

import { AccountActionError } from "@/lib/errors/accountErrorMessages";

const SAVE_FAILED = "Couldn't save your export on this phone, please try again";

export async function saveDataExportFile(requestId: string, payload: unknown): Promise<void> {
  const directory = FileSystem.cacheDirectory;
  if (!directory) {
    throw new AccountActionError("unknown", SAVE_FAILED);
  }

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new AccountActionError("unknown", SAVE_FAILED);
  }

  const uri = `${directory}tara-export-${requestId}.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(payload, null, 2));
  await Sharing.shareAsync(uri, {
    mimeType: "application/json",
    dialogTitle: "Save your Tara export",
    UTI: "public.json",
  });
}
