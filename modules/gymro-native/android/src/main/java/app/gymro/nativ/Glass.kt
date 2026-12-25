package app.gymro.nativ

import android.content.Context
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Outline
import android.graphics.RenderEffect
import android.graphics.RenderNode
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import android.view.View
import android.view.ViewOutlineProvider
import android.view.ViewTreeObserver
import androidx.annotation.RequiresApi
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import java.lang.ref.WeakReference

/** Was hinter dem Glas liegt. Zeichnet sich einmal auf, das Glas benutzt dieselbe Aufzeichnung noch einmal. */
class GlassTarget(context: Context, app: AppContext) : ExpoView(context, app) {
  val node: RenderNode? = if (Build.VERSION.SDK_INT >= 31) RenderNode("gymro-behind") else null
  override fun onAttachedToWindow() { super.onAttachedToWindow(); current = WeakReference(this) }
  override fun dispatchDraw(canvas: Canvas) {
    val n = node
    if (n == null || !canvas.isHardwareAccelerated || width == 0 || height == 0) return super.dispatchDraw(canvas)
    n.setPosition(0, 0, width, height)
    val c = n.beginRecording(width, height)
    try { super.dispatchDraw(c) } finally { n.endRecording() }
    canvas.drawRenderNode(n)
  }
  companion object { var current: WeakReference<GlassTarget>? = null }
}

/** Weichgezeichneter Hintergrund mit gebogenem Rand wie bei dickem Glas. Ab Android 12, der Rand ab Android 13. */
class GlassView(context: Context, app: AppContext) : ExpoView(context, app), ViewTreeObserver.OnPreDrawListener {
  private val node: RenderNode? = if (Build.VERSION.SDK_INT >= 31) RenderNode("gymro-glass") else null
  private val dp = resources.displayMetrics.density
  private val a = IntArray(2)
  private val b = IntArray(2)
  private var obs: ViewTreeObserver? = null
  var radius = 0f
    set(v) { field = v * dp; invalidateOutline(); effect() }

  init {
    setWillNotDraw(false); clipToOutline = true
    outlineProvider = object : ViewOutlineProvider() { override fun getOutline(v: View, o: Outline) { o.setRoundRect(0, 0, v.width, v.height, minOf(radius, v.height / 2f)) } }
  }
  override fun onAttachedToWindow() { super.onAttachedToWindow(); if (node != null) { obs = viewTreeObserver; obs?.addOnPreDrawListener(this) } }
  override fun onDetachedFromWindow() { (if (obs?.isAlive == true) obs else viewTreeObserver)?.removeOnPreDrawListener(this); obs = null; super.onDetachedFromWindow() }
  override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) { super.onSizeChanged(w, h, ow, oh); invalidateOutline(); effect() }

  private fun effect() { if (Build.VERSION.SDK_INT >= 31 && width > 0 && height > 0) node?.setRenderEffect(build()) }
  @RequiresApi(31) private fun build(): RenderEffect {
    val vivid = RenderEffect.createColorFilterEffect(ColorMatrixColorFilter(ColorMatrix().apply { setSaturation(1.5f) }))
    val soft = RenderEffect.createBlurEffect(9f * dp, 9f * dp, vivid, Shader.TileMode.CLAMP)
    if (Build.VERSION.SDK_INT < 33) return soft
    return try { RenderEffect.createChainEffect(lens(), soft) } catch (_: Exception) { soft }
  }
  @RequiresApi(33) private fun lens(): RenderEffect {
    val s = RuntimeShader(LENS)
    s.setFloatUniform("size", width.toFloat(), height.toFloat()); s.setFloatUniform("r", minOf(radius, height / 2f)); s.setFloatUniform("edge", 16f * dp); s.setFloatUniform("bend", 22f * dp)
    return RenderEffect.createRuntimeShaderEffect(s, "content")
  }

  /** Läuft vor jedem gezeichneten Bild. Steht der Bildschirm still, passiert nichts. */
  override fun onPreDraw(): Boolean { record(); return true }
  private fun record() {
    val n = node ?: return; val t = GlassTarget.current?.get() ?: return; val behind = t.node ?: return
    if (width == 0 || height == 0 || !behind.hasDisplayList()) return
    t.getLocationInWindow(a); getLocationInWindow(b)
    n.setPosition(0, 0, width, height)
    val c = n.beginRecording(width, height)
    try { c.translate((a[0] - b[0]).toFloat(), (a[1] - b[1]).toFloat()); c.drawRenderNode(behind) } finally { n.endRecording() }
  }
  override fun onDraw(canvas: Canvas) { super.onDraw(canvas); val n = node; if (n != null && canvas.isHardwareAccelerated) { if (!n.hasDisplayList()) record(); if (n.hasDisplayList()) canvas.drawRenderNode(n) } }

  private companion object {
    // Abstand zum abgerundeten Rand bestimmen und das Bild dort nach innen biegen
    const val LENS = """
      uniform shader content; uniform float2 size; uniform float r; uniform float edge; uniform float bend;
      float dist(float2 p) { float2 q = abs(p) - size * 0.5 + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      half4 main(float2 at) {
        float2 p = at - size * 0.5; float d = dist(p); float k = clamp(1.0 + d / edge, 0.0, 1.0);
        float2 g = float2(dist(p + float2(1.0, 0.0)) - dist(p - float2(1.0, 0.0)), dist(p + float2(0.0, 1.0)) - dist(p - float2(0.0, 1.0)));
        float l = max(length(g), 0.001);
        half4 c = content.eval(clamp(at - g / l * k * k * bend, float2(1.0), size - 1.0));
        return half4(c.rgb + half3(0.10 * k * k * k) * c.a, c.a);
      }"""
  }
}
