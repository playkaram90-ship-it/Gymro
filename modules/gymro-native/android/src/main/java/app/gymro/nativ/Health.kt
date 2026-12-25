package app.gymro.nativ

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.*
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

object Health {
  private val perms = mapOf("sleep" to HealthPermission.getReadPermission(SleepSessionRecord::class), "weight" to HealthPermission.getReadPermission(WeightRecord::class),
    "steps" to HealthPermission.getReadPermission(StepsRecord::class), "pulse" to HealthPermission.getReadPermission(RestingHeartRateRecord::class))
  fun available(c: Context) = HealthConnectClient.getSdkStatus(c) == HealthConnectClient.SDK_AVAILABLE
  suspend fun granted(c: Context): List<String> { if (!available(c)) return emptyList(); val g = HealthConnectClient.getOrCreate(c).permissionController.getGrantedPermissions(); return perms.filter { it.value in g }.keys.toList() }
  fun request(a: Activity) { a.startActivityForResult(PermissionController.createRequestPermissionResultContract().createIntent(a, perms.values.toSet()), 4711) }
  fun settings(c: Context) { c.startActivity(Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
  /** Liest nur, was freigegeben ist. Fehlende Werte bleiben weg. */
  suspend fun read(c: Context): Map<String, Any> {
    val g = granted(c); if (g.isEmpty()) return emptyMap()
    val cl = HealthConnectClient.getOrCreate(c); val now = Instant.now(); val out = HashMap<String, Any>()
    val day = LocalDate.now().atStartOfDay(ZoneId.systemDefault()).toInstant()
    suspend fun safe(b: suspend () -> Unit) { try { b() } catch (_: Exception) {} }
    if ("sleep" in g) safe { val r = cl.readRecords(ReadRecordsRequest(SleepSessionRecord::class, TimeRangeFilter.between(now.minus(Duration.ofHours(30)), now))).records.maxByOrNull { Duration.between(it.startTime, it.endTime) }; if (r != null) out["sleepHours"] = Duration.between(r.startTime, r.endTime).toMinutes() / 60.0 }
    if ("weight" in g) safe { val r = cl.readRecords(ReadRecordsRequest(WeightRecord::class, TimeRangeFilter.between(now.minus(Duration.ofDays(30)), now))).records.maxByOrNull { it.time }; if (r != null) { out["weightKg"] = r.weight.inKilograms; out["weightDate"] = r.time.atZone(ZoneId.systemDefault()).toLocalDate().toString() } }
    if ("steps" in g) safe { cl.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(day, now)))[StepsRecord.COUNT_TOTAL]?.let { out["steps"] = it.toDouble() } }
    if ("pulse" in g) safe { cl.readRecords(ReadRecordsRequest(RestingHeartRateRecord::class, TimeRangeFilter.between(now.minus(Duration.ofDays(3)), now))).records.maxByOrNull { it.time }?.let { out["restingPulse"] = it.beatsPerMinute.toDouble() } }
    return out
  }
}

class HealthInfoActivity : Activity() {
  override fun onCreate(b: Bundle?) { super.onCreate(b); AlertDialog.Builder(this).setTitle("Gymro").setMessage(R.string.gymro_health).setPositiveButton(android.R.string.ok) { _, _ -> finish() }.setOnDismissListener { finish() }.show() }
}
