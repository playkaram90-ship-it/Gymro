package app.gymro.nativ

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale

/** Ein Satz zuhören, Text melden, fertig. Ob danach weiter zugehört wird, entscheidet die Oberfläche. Es wird nichts aufgenommen. */
class Voice(private val ctx: Context, private val send: (Map<String, Any?>) -> Unit) {
  private val main = Handler(Looper.getMainLooper())
  private var rec: SpeechRecognizer? = null
  private var tts: TextToSpeech? = null
  private var ready = false
  private var run = 0
  private var heard = ""

  fun available() = try { SpeechRecognizer.isRecognitionAvailable(ctx) } catch (_: Exception) { false }
  private fun error(s: String) = send(mapOf("type" to "error", "text" to s))

  fun start(tag: String) = main.post { tts?.stop(); open(tag, false) }
  private fun open(tag: String, offline: Boolean) {
    kill(); val me = ++run; heard = ""
    try {
      val r = SpeechRecognizer.createSpeechRecognizer(ctx); rec = r
      r.setRecognitionListener(object : RecognitionListener {
        private fun text(b: Bundle?) = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()?.trim().orEmpty()
        private fun end(s: String) { kill(); if (s.isNotEmpty()) send(mapOf("type" to "final", "text" to s)) else error("silence") }
        override fun onPartialResults(b: Bundle?) { val s = text(b); if (me == run && s.isNotEmpty()) { heard = s; send(mapOf("type" to "part", "text" to s)) } }
        override fun onResults(b: Bundle?) { if (me == run) end(text(b).ifEmpty { heard }) }
        override fun onRmsChanged(v: Float) { if (me == run) send(mapOf("type" to "level", "level" to ((v + 2f) / 12f).coerceIn(0f, 1f).toDouble())) }
        override fun onError(code: Int) {
          if (me != run) return
          if (heard.isNotEmpty()) return end(heard) // Gehörtes nie wegwerfen
          when (code) {
            SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> end("")
            SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER -> if (!offline) open(tag, true) else { kill(); error("network") }
            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> { kill(); error("permission") }
            12, 13 -> { kill(); error("language") } // Sprache fehlt auf dem Handy (ab Android 12)
            else -> { kill(); error("fail") }
          }
        }
        override fun onReadyForSpeech(b: Bundle?) {}
        override fun onBeginningOfSpeech() {}
        override fun onBufferReceived(b: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onEvent(t: Int, b: Bundle?) {}
      })
      r.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        .putExtra(RecognizerIntent.EXTRA_LANGUAGE, tag).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, ctx.packageName).putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, offline)
        .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
        .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L))
    } catch (_: Exception) { kill(); error("fail") }
  }
  private fun kill() { run++; rec?.let { try { it.cancel(); it.destroy() } catch (_: Exception) {} }; rec = null }
  fun finish() = main.post { try { rec?.stopListening() } catch (_: Exception) {} }
  /** tell: Die App ging in den Hintergrund. Dann hört das Mikrofon sofort auf. */
  fun stop(tell: Boolean) = main.post { val on = rec != null; kill(); tts?.stop(); if (tell && on) error("stopped") }

  fun speak(s: String, tag: String) = main.post {
    kill()
    val go = { t: TextToSpeech ->
      t.language = Locale.forLanguageTag(tag)
      if (t.speak(s, TextToSpeech.QUEUE_FLUSH, null, "g") != TextToSpeech.SUCCESS) send(mapOf("type" to "spoken"))
    }
    val now = tts
    if (now != null && ready) go(now) else {
      tts?.shutdown(); ready = false
      tts = TextToSpeech(ctx) { st -> main.post {
        val t = tts
        if (st != TextToSpeech.SUCCESS || t == null) send(mapOf("type" to "spoken")) else {
          ready = true
          t.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) { send(mapOf("type" to "spoken")) }
            @Deprecated("alt") override fun onError(id: String?) { send(mapOf("type" to "spoken")) }
          })
          go(t)
        }
      } }
    }
  }
  fun close() { main.post { kill(); tts?.shutdown(); tts = null; ready = false } }
}
