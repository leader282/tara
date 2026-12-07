import AVFoundation
import ExpoModulesCore

/// The YouTube player's WebView uses the app's audio session. With the playback category (and the
/// audio background mode) its sound keeps going when the phone locks.
public class TaraPlaybackModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TaraPlayback")

    Function("start") { (_ title: String, _ playing: Bool) in
      let session = AVAudioSession.sharedInstance()
      try? session.setCategory(.playback, mode: .default, options: [])
      try? session.setActive(true)
    }

    Function("stop") {
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
  }
}
