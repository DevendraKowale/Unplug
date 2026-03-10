package expo.modules.appblocking

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

// ─────────────────────────────────────────────────────────────────────────────
//  Data models
// ─────────────────────────────────────────────────────────────────────────────

data class BlockedAppConfig(
    val packageName: String,
    val appName: String,
    val mode: String,              // "gentle" | "hard"
    val scheduleDays: List<Int>,   // 0=Sun … 6=Sat; empty = every day
    val scheduleStartHour: Int,    // 0–23; both 0 means all-day
    val scheduleEndHour: Int,
)

data class ActiveSession(
    val id: String,
    val packageName: String,
    val appName: String,
    val mode: String,
    val startedAt: Long,
    val durationMs: Long,          // 0 = indefinite
    val overrideCount: Int = 0,
    val tempOverrideUntil: Long = 0L, // 0 = none active
)

// ─────────────────────────────────────────────────────────────────────────────
//  Repository  (process-singleton, shared by Module and AccessibilityService)
// ─────────────────────────────────────────────────────────────────────────────

object BlockingStateRepository {

    private const val PREFS_NAME       = "unplug_blocking"
    private const val KEY_BLOCKED_APPS = "blocked_apps"
    private const val KEY_SESSIONS     = "active_sessions"

    @Volatile private lateinit var prefs: SharedPreferences

    fun init(context: Context) {
        if (!::prefs.isInitialized) {
            prefs = context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        }
    }

    // ── Blocked apps ──────────────────────────────────────────────────────────

    fun getBlockedApps(): List<BlockedAppConfig> {
        val json = prefs.getString(KEY_BLOCKED_APPS, "[]") ?: "[]"
        return runCatching {
            val arr = JSONArray(json)
            (0 until arr.length()).map { arr.getJSONObject(it).toBlockedApp() }
        }.getOrDefault(emptyList())
    }

    fun setBlockedApps(apps: List<BlockedAppConfig>) {
        val arr = JSONArray().apply { apps.forEach { put(it.toJson()) } }
        prefs.edit().putString(KEY_BLOCKED_APPS, arr.toString()).apply()
    }

    // ── Sessions ──────────────────────────────────────────────────────────────

    fun getActiveSessions(): List<ActiveSession> {
        val json = prefs.getString(KEY_SESSIONS, "[]") ?: "[]"
        return runCatching {
            val arr = JSONArray(json)
            (0 until arr.length()).map { arr.getJSONObject(it).toSession() }
        }.getOrDefault(emptyList())
    }

    fun addSession(session: ActiveSession) {
        val sessions = getActiveSessions().toMutableList()
        sessions.removeAll { it.id == session.id }
        sessions.add(session)
        saveSessions(sessions)
    }

    fun removeSession(sessionId: String) {
        saveSessions(getActiveSessions().filter { it.id != sessionId })
    }

    fun updateSession(sessionId: String, block: (ActiveSession) -> ActiveSession) {
        val sessions = getActiveSessions().map { if (it.id == sessionId) block(it) else it }
        saveSessions(sessions)
    }

    fun generateSessionId(): String = UUID.randomUUID().toString()

    private fun saveSessions(sessions: List<ActiveSession>) {
        val arr = JSONArray().apply { sessions.forEach { put(it.toJson()) } }
        prefs.edit().putString(KEY_SESSIONS, arr.toString()).apply()
    }

    // ── Schedule helper ───────────────────────────────────────────────────────

    /**
     * Returns the config if the given package is currently scheduled to be blocked.
     * "Scheduled" means:
     *   - No schedule set (scheduleDays is empty AND both hours are 0) → always active.
     *   - Otherwise: current day AND hour must fall within the configured window.
     */
    fun findActiveConfig(packageName: String): BlockedAppConfig? {
        val config = getBlockedApps().find { it.packageName == packageName } ?: return null
        val alwaysOn = config.scheduleDays.isEmpty() &&
                config.scheduleStartHour == 0 && config.scheduleEndHour == 0
        if (alwaysOn) return config

        val cal     = java.util.Calendar.getInstance()
        val dayOfWeek = cal.get(java.util.Calendar.DAY_OF_WEEK) - 1  // 0=Sun
        val hour    = cal.get(java.util.Calendar.HOUR_OF_DAY)

        val dayMatch  = dayOfWeek in config.scheduleDays
        val hourMatch = if (config.scheduleStartHour < config.scheduleEndHour)
            hour >= config.scheduleStartHour && hour < config.scheduleEndHour
        else
            hour >= config.scheduleStartHour || hour < config.scheduleEndHour  // overnight

        return if (dayMatch && hourMatch) config else null
    }

    /**
     * Finds the active session for the package, if any.
     * Cleans up expired sessions as a side-effect.
     */
    fun findActiveSession(packageName: String): ActiveSession? {
        val now = System.currentTimeMillis()
        val sessions = getActiveSessions()
        val expired = sessions.filter { s ->
            s.durationMs > 0 && now > s.startedAt + s.durationMs
        }
        if (expired.isNotEmpty()) saveSessions(sessions - expired.toSet())
        return sessions
            .filter { it.packageName == packageName }
            .firstOrNull { s -> s.durationMs == 0L || now <= s.startedAt + s.durationMs }
    }

    // ── JSON serialisation ────────────────────────────────────────────────────

    private fun BlockedAppConfig.toJson() = JSONObject().apply {
        put("packageName",       packageName)
        put("appName",           appName)
        put("mode",              mode)
        put("scheduleDays",      JSONArray(scheduleDays))
        put("scheduleStartHour", scheduleStartHour)
        put("scheduleEndHour",   scheduleEndHour)
    }

    private fun JSONObject.toBlockedApp() = BlockedAppConfig(
        packageName       = getString("packageName"),
        appName           = getString("appName"),
        mode              = getString("mode"),
        scheduleDays      = getJSONArray("scheduleDays").let { arr ->
                                (0 until arr.length()).map { arr.getInt(it) }
                            },
        scheduleStartHour = getInt("scheduleStartHour"),
        scheduleEndHour   = getInt("scheduleEndHour"),
    )

    private fun ActiveSession.toJson() = JSONObject().apply {
        put("id",                id)
        put("packageName",       packageName)
        put("appName",           appName)
        put("mode",              mode)
        put("startedAt",         startedAt)
        put("durationMs",        durationMs)
        put("overrideCount",     overrideCount)
        put("tempOverrideUntil", tempOverrideUntil)
    }

    private fun JSONObject.toSession() = ActiveSession(
        id                = getString("id"),
        packageName       = getString("packageName"),
        appName           = getString("appName"),
        mode              = getString("mode"),
        startedAt         = getLong("startedAt"),
        durationMs        = getLong("durationMs"),
        overrideCount     = getInt("overrideCount"),
        tempOverrideUntil = getLong("tempOverrideUntil"),
    )
}
