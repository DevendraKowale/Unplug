package expo.modules.screentime

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Process
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Calendar

class ScreenTimeModule : Module() {

    // ─── Convenience accessor ─────────────────────────────────────────────────
    private val ctx: Context
        get() = appContext.reactContext
            ?: throw IllegalStateException("React context is not available")

    // ─── Module definition ────────────────────────────────────────────────────
    override fun definition() = ModuleDefinition {

        Name("ScreenTime")

        // ── hasUsagePermission ────────────────────────────────────────────────
        // Checks whether the user has granted the special "Usage access" app-op.
        // Regular runtime permissions cannot grant this; the user must navigate
        // to Settings → Apps → Special app access → Usage access manually.
        AsyncFunction("hasUsagePermission") {
            checkUsagePermission()
        }

        // ── openUsageSettings ─────────────────────────────────────────────────
        // Launches the system Usage Access settings screen so the user can
        // grant permission without leaving the app.
        AsyncFunction("openUsageSettings") {
            val intent = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            ctx.startActivity(intent)
        }

        // ── getUsageForPeriod ─────────────────────────────────────────────────
        // Returns per-app foreground time and open counts for the requested
        // period ('today' | 'week' | 'month').
        // Throws if usage permission has not been granted.
        AsyncFunction("getUsageForPeriod") { period: String ->
            if (!checkUsagePermission()) {
                throw SecurityException(
                    "Usage access permission not granted. " +
                    "Call openUsageSettings() first."
                )
            }
            fetchUsageStats(period)
        }
    }

    // ─── Permission check ─────────────────────────────────────────────────────
    private fun checkUsagePermission(): Boolean {
        val appOps = ctx.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
        val mode = appOps.checkOpNoThrow(
            AppOpsManager.OPSTR_GET_USAGE_STATS,
            Process.myUid(),
            ctx.packageName
        )
        return mode == AppOpsManager.MODE_ALLOWED
    }

    // ─── Time window helpers ──────────────────────────────────────────────────
    /**
     * Returns (startTimeMs, endTimeMs) for the requested period.
     * Start is always midnight of the relevant boundary; end is now.
     */
    private fun periodBounds(period: String): Pair<Long, Long> {
        val end = System.currentTimeMillis()
        val cal = Calendar.getInstance()

        when (period) {
            "week" -> {
                // Roll back to the first day of the current week at 00:00:00
                cal.set(Calendar.DAY_OF_WEEK, cal.firstDayOfWeek)
                cal.truncateTime()
            }
            "month" -> {
                // Roll back to the 1st of the current month at 00:00:00
                cal.set(Calendar.DAY_OF_MONTH, 1)
                cal.truncateTime()
            }
            else -> {
                // 'today' – midnight of today
                cal.truncateTime()
            }
        }

        return Pair(cal.timeInMillis, end)
    }

    private fun Calendar.truncateTime() {
        set(Calendar.HOUR_OF_DAY, 0)
        set(Calendar.MINUTE,      0)
        set(Calendar.SECOND,      0)
        set(Calendar.MILLISECOND, 0)
    }

    // ─── Core data fetch ──────────────────────────────────────────────────────
    /**
     * Queries UsageStatsManager for the given period, merges per-package totals,
     * and enriches each entry with an open-count from the events stream.
     *
     * Returns a list of maps that Expo's JS bridge converts to JS objects.
     * Each map has: appName, packageName, totalTimeMs, openCount.
     *
     * System apps and apps with 0 ms foreground time are excluded.
     * Results are sorted by totalTimeMs descending.
     */
    private fun fetchUsageStats(period: String): List<Map<String, Any>> {
        val usm  = ctx.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
        val pm   = ctx.packageManager
        val (start, end) = periodBounds(period)

        // queryAndAggregateUsageStats: merges multiple intervals into one record
        // per package, covering the exact [start, end] window.
        val aggregated = usm.queryAndAggregateUsageStats(start, end)
            ?: return emptyList()

        // Count MOVE_TO_FOREGROUND events per package to derive open counts.
        val openCounts = countForegroundEvents(usm, start, end)

        return aggregated.values
            .asSequence()
            .filter { it.totalTimeInForeground > 0 }
            .filter { !isSystemPackage(pm, it.packageName) }
            .mapNotNull { stat ->
                runCatching {
                    val info    = pm.getApplicationInfo(stat.packageName, 0)
                    val appName = pm.getApplicationLabel(info).toString()
                    mapOf(
                        "appName"     to appName,
                        "packageName" to stat.packageName,
                        "totalTimeMs" to stat.totalTimeInForeground,
                        "openCount"   to (openCounts[stat.packageName] ?: 0)
                    )
                }.getOrNull()  // silently drop unresolvable packages
            }
            .sortedByDescending { (it["totalTimeMs"] as Long) }
            .toList()
    }

    // ─── Open-count via event stream ──────────────────────────────────────────
    /**
     * Walks the UsageEvents stream for the time window and counts every
     * MOVE_TO_FOREGROUND event per package name.
     *
     * This is more accurate than UsageStats.lastTimeUsed comparisons because
     * it captures every individual app-open within the window.
     */
    private fun countForegroundEvents(
        usm: UsageStatsManager,
        start: Long,
        end: Long
    ): Map<String, Int> {
        val counts = mutableMapOf<String, Int>()
        val events = usm.queryEvents(start, end)
        val event  = UsageEvents.Event()

        while (events.hasNextEvent()) {
            events.getNextEvent(event)
            if (event.eventType == UsageEvents.Event.MOVE_TO_FOREGROUND) {
                counts[event.packageName] = (counts[event.packageName] ?: 0) + 1
            }
        }

        return counts
    }

    // ─── System-app filter ────────────────────────────────────────────────────
    /**
     * Returns true if the package is a system app without a launcher icon.
     * This removes low-level services (phone, launcher, com.android.*) that
     * always appear at the top of UsageStats but are not meaningful to users.
     *
     * Heuristic: a package is "system" if it has FLAG_SYSTEM *and* has no
     * launcher intent registered with the package manager.
     */
    private fun isSystemPackage(pm: PackageManager, packageName: String): Boolean {
        return runCatching {
            val info    = pm.getApplicationInfo(packageName, 0)
            val isSystem = info.flags and android.content.pm.ApplicationInfo.FLAG_SYSTEM != 0
            if (!isSystem) return false
            val launch  = pm.getLaunchIntentForPackage(packageName)
            launch == null   // system app with no launcher = background service
        }.getOrDefault(true)
    }
}
