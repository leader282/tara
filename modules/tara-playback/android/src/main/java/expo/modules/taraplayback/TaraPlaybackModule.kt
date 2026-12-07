package expo.modules.taraplayback

import android.content.Intent
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import androidx.core.content.ContextCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class TaraPlaybackModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TaraPlayback")

    Function("start") { title: String, playing: Boolean ->
      val context = appContext.reactContext ?: return@Function
      val intent = Intent(context, PlaybackService::class.java)
        .putExtra(PlaybackService.EXTRA_TITLE, title)
        .putExtra(PlaybackService.EXTRA_PLAYING, playing)
      try {
        ContextCompat.startForegroundService(context, intent)
      } catch (error: Exception) {
        // Android refuses to start it from the background (for example when the partner presses
        // play while this phone is locked). Playback still works while Tara is open.
      }
      keepWebViewsAwake()
    }

    Function("stop") {
      appContext.reactContext?.let { context ->
        context.stopService(Intent(context, PlaybackService::class.java))
      }
      Unit
    }
  }

  /** A WebView's page drops to a low priority once it's out of sight; the player's must not. */
  private fun keepWebViewsAwake() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      forEachWebView(activity.window.decorView) { webView ->
        webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
      }
    }
  }

  private fun forEachWebView(view: View, action: (WebView) -> Unit) {
    if (view is WebView) {
      action(view)
      return
    }
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        forEachWebView(view.getChildAt(index), action)
      }
    }
  }
}
