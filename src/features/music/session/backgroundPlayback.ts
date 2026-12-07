import { requireOptionalNativeModule } from "expo";

type TaraPlaybackModule = {
  start: (title: string, playing: boolean) => void;
  stop: () => void;
};

// Missing in builds made before modules/tara-playback existed; music then stops with the screen, as before.
const native = requireOptionalNativeModule<TaraPlaybackModule>("TaraPlayback");

/** Keeps Listen together playing with the screen off: a foreground service on Android, the playback audio session on iOS. */
export function keepPlayingInBackground(title: string, playing: boolean) {
  try {
    native?.start(title, playing);
  } catch {
    // Playback carries on while Tara is open.
  }
}

export function stopPlayingInBackground() {
  try {
    native?.stop();
  } catch {
    // Nothing was running.
  }
}
