package expo.modules.appblocking

import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.text.TextUtils
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID

// ─────────────────────────────────────────────────────────────────────────────
//  AppBlockingModule
//
//  Expo native module that surfaces the app-blocking system to React Native.
//  Persists state to SharedPreferences (via BlockingStateRepository) so the
//  AccessibilityService can read it even when the JS engine is not running.
// ─────────────────────────────────────────────────────────────────────────────

class AppBlockingModule : Module() {

    // ── Companion: cross-process notification channel ─────────────────────────
    companion object {
        /** Set when the React Native app is alive; cleared on destroy. */
        @Volatile var instance: AppBlockingModule? = null

        /**
         * Called by UnPlugAccessibilityService whenever a blocked app is
         * detected.  No-op if the JS engine is not running.
         */
        fun notifyBlockedApp(
            packageName: String,
            appName: String,
            mode: String,
            sessionId: String,
            sessionEndTime: Long,
        ): Boolean {
            return instance?.let { mod ->
                mod.sendEvent(
                    "onBlockedAppDetected",
                    mapOf(
                        "packageName"    to packageName,
                        "appName"        to appName,
                        "mode"           to mode,
                        "sessionId"      to sessionId,
                        "sessionEndTime" to sessionEndTime,
                        "timestamp"      to System.currentTimeMillis(),
                    )
                )
                true
            } ?: false
        }
    }

    // ── Helpers ───────────────────────────────────────────────────────────────

    private val ctx: Context
        get() = appContext.reactContext
            ?: throw IllegalStateException("React context unavailable")

    // ── Module definition ─────────────────────────────────────────────────────

    override fun definition() = ModuleDefinition {

        Name("AppBlocking")

        // Events emitted to the React Native layer
        Events(
            "onBlockedAppDetected", // AccessibilityService → JS overlay trigger
            "onSessionExpired",     // Fired when a timed session's clock runs out
            "onOverrideGranted",    // Fired when a temp override is created
        )

        // ── Lifecycle ─────────────────────────────────────────────────────────
        OnCreate {
            instance = this@AppBlockingModule
            BlockingStateRepository.init(ctx)
        }
        OnDestroy {
            if (instance === this@AppBlockingModule) instance = null
        }

        // ── Accessibility status ──────────────────────────────────────────────

        AsyncFunction("isAccessibilityEnabled") {
            isAccessibilityEnabled()
        }

        AsyncFunction("openAccessibilitySettings") {
            val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            ctx.startActivity(intent)
        }

        // ── Blocked-app list ──────────────────────────────────────────────────

        /**
         * Full replacement sync: JS sends the current list from MMKV;
         * we write it to SharedPreferences so the AccessibilityService can
         * read it without touching the JS layer at all.
         */
        AsyncFunction("syncBlockedApps") { apps: List<Map<String, Any>> ->
            val configs = apps.map { map ->
                BlockedAppConfig(
                    packageName       = map["packageName"] as String,
                    appName           = map["appName"] as String,
                    mode              = map["mode"] as String,
                    scheduleDays      = (map["scheduleDays"] as? List<*>)
                                            ?.filterIsInstance<Int>() ?: emptyList(),
                    scheduleStartHour = (map["scheduleStartHour"] as? Int) ?: 0,
                    scheduleEndHour   = (map["scheduleEndHour"]   as? Int) ?: 0,
                )
            }
            BlockingStateRepository.setBlockedApps(configs)
        }

        // ── Session management ────────────────────────────────────────────────

        AsyncFunction("startBlockSession") { packageName: String, appName: String,
                                             mode: String, durationMs: Double ->
            val session = ActiveSession(
                id          = UUID.randomUUID().toString(),
                packageName = packageName,
                appName     = appName,
                mode        = mode,
                startedAt   = System.currentTimeMillis(),
                durationMs  = durationMs.toLong(),
            )
            BlockingStateRepository.addSession(session)

            // Schedule a delayed event for timed sessions
            if (session.durationMs > 0L) {
                scheduleSessionExpiry(session.id, session.durationMs)
            }

            session.id
        }

        AsyncFunction("endBlockSession") { sessionId: String ->
            BlockingStateRepository.removeSession(sessionId)
        }

        // ── Gentle-mode pass-through ──────────────────────────────────────────

        /**
         * Grants a temporary bypass window.  The AccessibilityService reads
         * `tempOverrideUntil` on each window event and skips the redirect while
         * the window is open.
         */
        AsyncFunction("allowTemporaryOverride") { sessionId: String, durationMs: Double ->
            val until = System.currentTimeMillis() + durationMs.toLong()
            BlockingStateRepository.updateSession(sessionId) { it.copy(tempOverrideUntil = until) }
            sendEvent("onOverrideGranted", mapOf("sessionId" to sessionId, "until" to until))
        }

        AsyncFunction("incrementOverrideCount") { sessionId: String ->
            BlockingStateRepository.updateSession(sessionId) {
                it.copy(overrideCount = it.overrideCount + 1)
            }
        }
    }

    // ── Accessibility check ───────────────────────────────────────────────────

    /**
     * Checks whether UnPlug's AccessibilityService is currently active by
     * scanning the enabled services string in Settings.
     */
    private fun isAccessibilityEnabled(): Boolean {
        val serviceName = "${ctx.packageName}/${UnPlugAccessibilityService::class.java.canonicalName}"
        return runCatching {
            val enabled = Settings.Secure.getString(
                ctx.contentResolver,
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
            ) ?: return false
            TextUtils.SimpleStringSplitter(':').apply { setString(enabled) }
                .any { it.equals(serviceName, ignoreCase = true) }
        }.getOrDefault(false)
    }

    // ── Session expiry ────────────────────────────────────────────────────────

    /**
     * Posts a Runnable on the main thread after [durationMs] to fire the
     * `onSessionExpired` event and clean up the session.
     *
     * For production apps, a WorkManager job would survive process death;
     * this simpler Handler approach is fine for foreground sessions.
     */
    private fun scheduleSessionExpiry(sessionId: String, durationMs: Long) {
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
            BlockingStateRepository.removeSession(sessionId)
            sendEvent("onSessionExpired", mapOf("sessionId" to sessionId))
        }, durationMs)
    }
}
