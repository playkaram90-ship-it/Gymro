package app.gymro.nativ

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.widget.RemoteViews

class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) = draw(c, m, ids)
  companion object {
    fun set(c: Context, top: String, title: String, sub: String) {
      c.getSharedPreferences("gymro_widget", 0).edit().putString("top", top).putString("title", title).putString("sub", sub).apply()
      val m = AppWidgetManager.getInstance(c) ?: return
      draw(c, m, m.getAppWidgetIds(ComponentName(c, TodayWidget::class.java)))
    }
    private fun draw(c: Context, m: AppWidgetManager, ids: IntArray) {
      val p = c.getSharedPreferences("gymro_widget", 0)
      for (id in ids) m.updateAppWidget(id, RemoteViews(c.packageName, R.layout.gymro_widget).apply {
        setTextViewText(R.id.top, p.getString("top", "")); setTextViewText(R.id.title, p.getString("title", "Gymro")); setTextViewText(R.id.sub, p.getString("sub", ""))
        c.packageManager.getLaunchIntentForPackage(c.packageName)?.let { setOnClickPendingIntent(R.id.root, PendingIntent.getActivity(c, 5, it, PendingIntent.FLAG_IMMUTABLE)) }
      })
    }
  }
}
