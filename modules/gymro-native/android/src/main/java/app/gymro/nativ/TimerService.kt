package app.gymro.nativ

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.*
import android.os.*
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import org.json.JSONArray
import org.json.JSONObject

/**
 * Hält Zeitpunkte statt Sekunden. Jede Phase hat ein Ende in Millisekunden (Uhrzeit).
 * Läuft als Vordergrunddienst, damit Ton und Vibration auch bei ausgeschaltetem Bildschirm kommen.
 */
class TimerService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private var wake: PowerManager.WakeLock? = null
  private var player: MediaPlayer? = null
  private var focus: AudioFocusRequest? = null
  private var lastEvent = 0L
  private val tick = Runnable { step() }

  override fun onBind(i: Intent?) = null

  override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
    val s = load(this)
    if (s == null) { show(JSONObject().put("phases", JSONArray())); finish(); return START_NOT_STICKY }
    show(s)
    when (i?.action) {
      START -> { lastEvent = System.currentTimeMillis(); notes().cancel(END_ID); hold(s) }
      PLUS -> { shift(s, 15000L); emit() }
      SKIP -> { skip(s); emit(); if (load(this) == null) { finish(); return START_NOT_STICKY } }
      STOP -> { save(this, null); emit(); finish(); return START_NOT_STICKY }
      else -> if (lastEvent == 0L) { lastEvent = System.currentTimeMillis() - 1500; hold(s) }
    }
    step()
    return START_STICKY
  }

  private fun hold(s: JSONObject) {
    wake?.let { if (it.isHeld) it.release() }
    val left = last(s) - System.currentTimeMillis() + OVER + 5000
    wake = (getSystemService(Context.POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "gymro:timer").apply { setReferenceCounted(false); acquire(left.coerceIn(5000, 3 * 3600_000L)) }
  }

  private data class Ev(val at: Long, val type: String, val phase: Int)

  private fun events(s: JSONObject): List<Ev> {
    val p = s.getJSONArray("phases"); val out = ArrayList<Ev>(); var from = s.optLong("start", 0)
    for (k in 0 until p.length()) {
      val o = p.getJSONObject(k); val end = o.getLong("end"); val len = end - from; val kind = o.optString("kind")
      if (kind == "rest" && len > 15000) out.add(Ev(end - 10000, "warn", k))
      if (kind != "rest" || p.length() > 1) for (n in 3 downTo 1) if (len > n * 1000L + 500) out.add(Ev(end - n * 1000L, "tick", k))
      out.add(Ev(end, "end", k)); from = end
    }
    if (p.length() == 1 && p.getJSONObject(0).optString("kind") == "rest") out.add(Ev(last(s) + OVER, "over", 0))
    return out.sortedBy { it.at }
  }

  private fun step() {
    val s = load(this) ?: return finish()
    val now = System.currentTimeMillis(); val ev = events(s)
    val due = ev.filter { it.at in (lastEvent + 1)..now }
    // Nur das jüngste Ereignis tönt, damit nach einer Verzögerung nichts durcheinander piept.
    due.lastOrNull()?.let { fire(it, s, now - it.at) }
    if (now > lastEvent) lastEvent = now
    val next = ev.firstOrNull { it.at > now }
    if (next == null) { save(this, null); emit(); finish(); return }
    show(s)
    handler.removeCallbacks(tick)
    handler.postDelayed(tick, (next.at - now).coerceAtLeast(1))
    alarm(next.at)
  }

  private fun fire(e: Ev, s: JSONObject, late: Long) {
    val sound = s.optBoolean("sound", true) && late < 4000; val vib = s.optBoolean("vibrate", true) && late < 4000
    when (e.type) {
      "tick" -> if (sound) play(R.raw.gymro_tick)
      "warn" -> { if (sound) play(R.raw.gymro_warn); if (vib) buzz(longArrayOf(0, 60, 80, 60)) }
      "end" -> {
        if (sound) play(R.raw.gymro_go); if (vib) buzz(longArrayOf(0, 180, 90, 320))
        if (e.phase == s.getJSONArray("phases").length() - 1) alert(s.optString("doneTitle"), s.optString("doneText"))
        emit()
      }
      "over" -> { if (vib) buzz(longArrayOf(0, 90, 60, 90)); alert(s.optString("overTitle"), s.optString("doneText")) }
    }
  }

  private fun play(res: Int) {
    try {
      val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val aa = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
      player?.release()
      focus?.let { am.abandonAudioFocusRequest(it) }
      val f = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(aa).build()
      focus = f; am.requestAudioFocus(f)
      player = MediaPlayer().apply {
        setAudioAttributes(aa)
        resources.openRawResourceFd(res).use { setDataSource(it.fileDescriptor, it.startOffset, it.length) }
        setOnCompletionListener { am.abandonAudioFocusRequest(f) }
        prepare(); start()
      }
    } catch (_: Exception) {}
  }

  private fun buzz(p: LongArray) {
    val v = if (Build.VERSION.SDK_INT >= 31) (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
      else @Suppress("DEPRECATION") (getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)
    try { v.vibrate(VibrationEffect.createWaveform(p, -1), AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()) } catch (_: Exception) {}
  }

  private fun alarmIntent() = PendingIntent.getForegroundService(this, 9, Intent(this, TimerService::class.java).setAction(TICK), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
  private fun alarm(at: Long) {
    val am = getSystemService(Context.ALARM_SERVICE) as AlarmManager
    try { am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarmIntent()) } catch (_: SecurityException) { am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, alarmIntent()) }
  }

  private fun notes() = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
  private fun open() = packageManager.getLaunchIntentForPackage(packageName)?.let { PendingIntent.getActivity(this, 1, it, PendingIntent.FLAG_IMMUTABLE) }
  private fun act(a: String, n: Int) = PendingIntent.getForegroundService(this, n, Intent(this, TimerService::class.java).setAction(a), PendingIntent.FLAG_IMMUTABLE)

  private fun show(s: JSONObject) {
    val nm = notes()
    nm.createNotificationChannel(NotificationChannel(CH, s.optString("channel", "Timer"), NotificationManager.IMPORTANCE_LOW).apply { lockscreenVisibility = Notification.VISIBILITY_PUBLIC; setShowBadge(false) })
    val p = s.getJSONArray("phases"); val now = System.currentTimeMillis()
    var cur: JSONObject? = null
    for (k in 0 until p.length()) if (p.getJSONObject(k).getLong("end") > now) { cur = p.getJSONObject(k); break }
    val c = cur ?: if (p.length() > 0) p.getJSONObject(p.length() - 1) else JSONObject().put("end", now)
    val b = NotificationCompat.Builder(this, CH).setSmallIcon(R.drawable.gymro_timer).setColor(0xFFCF1B2B.toInt())
      .setContentTitle(if (cur == null) s.optString("overTitle", "Gymro") else c.optString("title", "Gymro")).setContentText(c.optString("text"))
      .setOngoing(true).setOnlyAlertOnce(true).setSilent(true).setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH).setWhen(c.getLong("end")).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(cur != null)
      .setRequestPromotedOngoing(true).setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE).setContentIntent(open())
    if (cur != null) { b.addAction(0, s.optString("plus", "+15 s"), act(PLUS, 2)); b.addAction(0, s.optString("skip", "Skip"), act(SKIP, 3)) }
    ServiceCompat.startForeground(this, ID, b.build(), if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0)
  }

  private fun alert(title: String, text: String) {
    if (title.isEmpty() || foreground) return
    val nm = notes()
    nm.createNotificationChannel(NotificationChannel(CH_END, title, NotificationManager.IMPORTANCE_HIGH).apply { setSound(null, null); enableVibration(false) })
    nm.notify(END_ID, NotificationCompat.Builder(this, CH_END).setSmallIcon(R.drawable.gymro_timer).setColor(0xFFCF1B2B.toInt()).setContentTitle(title).setContentText(text).setAutoCancel(true).setTimeoutAfter(120000).setContentIntent(open()).build())
  }

  private fun finish() {
    handler.removeCallbacks(tick)
    (getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(alarmIntent())
    lastEvent = 0
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    wake?.let { if (it.isHeld) it.release() }; wake = null
    handler.postDelayed({ if (load(this) == null) stopSelf() }, 1200) // Ton ausklingen lassen
  }

  override fun onDestroy() { handler.removeCallbacksAndMessages(null); player?.release(); player = null; wake?.let { if (it.isHeld) it.release() }; super.onDestroy() }

  private fun emit() { listener?.invoke(raw(this)) }

  companion object {
    const val START = "start"; const val STOP = "stop"; const val PLUS = "plus"; const val SKIP = "skip"; const val TICK = "tick"
    const val CH = "gymro_timer"; const val CH_END = "gymro_end"; const val ID = 41; const val END_ID = 42; const val OVER = 60000L
    @Volatile var listener: ((String?) -> Unit)? = null
    @Volatile var foreground = false
    private fun prefs(c: Context) = c.getSharedPreferences("gymro_timer", Context.MODE_PRIVATE)
    fun raw(c: Context): String? = prefs(c).getString("s", null)
    fun load(c: Context): JSONObject? = raw(c)?.let { try { JSONObject(it) } catch (_: Exception) { null } }
    fun save(c: Context, s: JSONObject?) { prefs(c).edit().apply { if (s == null) remove("s") else putString("s", s.toString()) }.commit() }
    fun last(s: JSONObject): Long { val p = s.getJSONArray("phases"); return if (p.length() == 0) 0 else p.getJSONObject(p.length() - 1).getLong("end") }
  }

  /** Verschiebt die laufende Phase und alle danach. */
  private fun shift(s: JSONObject, d: Long) {
    val now = System.currentTimeMillis(); val p = s.getJSONArray("phases"); var any = false
    for (k in 0 until p.length()) { val o = p.getJSONObject(k); if (o.getLong("end") > now) { o.put("end", (o.getLong("end") + d).coerceAtLeast(now)); any = true } }
    if (any) { save(this, s); hold(s) }
  }
  private fun skip(s: JSONObject) {
    val now = System.currentTimeMillis(); val p = s.getJSONArray("phases"); var delta = -1L; val keep = JSONArray()
    for (k in 0 until p.length()) { val o = p.getJSONObject(k); val e = o.getLong("end"); if (e > now) { if (delta < 0) { delta = e - now; continue }; o.put("end", e - delta) } else continue; keep.put(o) }
    lastEvent = now
    if (keep.length() == 0) save(this, null) else save(this, s.put("phases", keep).put("start", now).put("skipped", s.optInt("skipped") + p.length() - keep.length()))
  }
}
