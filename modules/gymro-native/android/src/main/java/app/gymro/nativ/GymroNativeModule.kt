package app.gymro.nativ

import android.app.LocaleManager
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.LocaleList
import android.provider.Settings
import androidx.core.content.ContextCompat
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class GymroNativeModule : Module() {
  private val ctx get() = appContext.reactContext!!.applicationContext
  private fun send(a: String) = ContextCompat.startForegroundService(ctx, Intent(ctx, TimerService::class.java).setAction(a))

  private val voice by lazy { Voice(ctx) { sendEvent("onVoice", it) } }

  override fun definition() = ModuleDefinition {
    Name("GymroNative")
    Events("onTimer", "onVoice")
    OnCreate { TimerService.foreground = true; TimerService.listener = { s -> sendEvent("onTimer", mapOf("state" to s)) } }
    OnDestroy { TimerService.listener = null; voice.close() }
    OnActivityEntersForeground { TimerService.foreground = true }
    OnActivityEntersBackground { TimerService.foreground = false; voice.stop(true) }

    View(GlassTarget::class) { Name("GlassTarget") }
    View(GlassView::class) { Name("GlassView"); Prop("radius") { v: GlassView, r: Float -> v.radius = r } }

    Function("startTimer") { s: String -> TimerService.save(ctx, JSONObject(s)); try { send(TimerService.START); true } catch (_: Exception) { false } }
    Function("stopTimer") { if (TimerService.raw(ctx) != null) { try { send(TimerService.STOP) } catch (_: Exception) { TimerService.save(ctx, null) } } }
    Function("plusTimer") { if (TimerService.raw(ctx) != null) send(TimerService.PLUS) }
    Function("skipTimer") { if (TimerService.raw(ctx) != null) send(TimerService.SKIP) }
    Function("getTimer") { TimerService.raw(ctx) }

    Function("setWidget") { top: String, title: String, sub: String -> TodayWidget.set(ctx, top, title, sub) }

    Function("voiceAvailable") { voice.available() }
    Function("voiceStart") { tag: String -> voice.start(tag) }
    Function("voiceFinish") { voice.finish() }
    Function("voiceStop") { voice.stop(false) }
    Function("voiceSpeak") { s: String, tag: String -> voice.speak(s, tag) }

    Function("mediaAllowed") { Media.allowed(ctx) }
    Function("nowPlaying") { Media.now(ctx) }
    Function("openMediaSettings") { ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    Function("openAppSettings") { ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }

    Function("healthAvailable") { Health.available(ctx) }
    AsyncFunction("healthGranted") Coroutine { -> Health.granted(ctx) }
    AsyncFunction("healthRead") Coroutine { -> Health.read(ctx) }
    Function("healthRequest") { appContext.currentActivity?.let { Health.request(it) } }
    Function("healthSettings") { Health.settings(ctx) }

    /** App-Sprache von Android 13 und neuer mitziehen. Leer heißt: wie das Handy. */
    Function("setAppLocale") { tag: String -> if (Build.VERSION.SDK_INT >= 33) ctx.getSystemService(LocaleManager::class.java).applicationLocales = if (tag.isEmpty()) LocaleList.getEmptyLocaleList() else LocaleList.forLanguageTags(tag) }
  }
}
