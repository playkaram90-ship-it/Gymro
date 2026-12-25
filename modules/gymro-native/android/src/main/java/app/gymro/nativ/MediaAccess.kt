package app.gymro.nativ

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.provider.Settings
import android.service.notification.NotificationListenerService

/** Leer mit Absicht: Android verlangt diesen Dienst für die Mediensitzung. Benachrichtigungen werden nicht gelesen. */
class MediaAccess : NotificationListenerService()

object Media {
  private fun me(c: Context) = ComponentName(c, MediaAccess::class.java)
  fun allowed(c: Context) = (Settings.Secure.getString(c.contentResolver, "enabled_notification_listeners") ?: "").split(":").any { ComponentName.unflattenFromString(it) == me(c) }
  fun now(c: Context): Map<String, String>? {
    if (!allowed(c)) return null
    return try {
      val s = (c.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager).getActiveSessions(me(c)).firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING } ?: return null
      val m = s.metadata ?: return null
      val t = m.getString(MediaMetadata.METADATA_KEY_TITLE) ?: return null
      val app = try { c.packageManager.getApplicationLabel(c.packageManager.getApplicationInfo(s.packageName, 0)).toString() } catch (_: Exception) { when (s.packageName) { "com.spotify.music" -> "Spotify"; "com.google.android.apps.youtube.music" -> "YouTube Music"; else -> "" } }
      mapOf("title" to t, "artist" to (m.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: ""), "app" to app)
    } catch (_: Exception) { null }
  }
}
