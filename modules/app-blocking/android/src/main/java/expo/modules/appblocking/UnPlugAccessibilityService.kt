package expo.modules.appblocking

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.Intent
import android.util.Log
import android.view.accessibility.AccessibilityEvent

// ─────────────────────────────────────────────────────────────────────────────
//  UnPlugAccessibilityService
//
//  Watches every TYPE_WINDOW_STATE_CHANGED event.  When the new foreground
//  package matches an active blocking session the service:
//    1.  Checks temp-override status (gentle-mode pass-through).
//    2.  Brings UnPlug to the foreground with blocking intent extras.
//    3.  Notifies the React Native layer (if the JS engine is alive) so the
//        overlay screen can render immediately without cold-start latency.
//
//  Hard-mode  →  redirects every time the blocked app appears.  No escape.
//  Gentle-mode →  redirects on first detection; AccessibilityService honours
//                  a `tempOverrideUntil` window written by AppBlockingModule
//                  after the user taps "Continue anyway".
// ─────────────────────────────────────────────────────────────────────────────

class UnPlugAccessibilityService : AccessibilityService() {

    companion object {
        private const val TAG = "UnPlugA11y"

        // ── System / critical whitelist ───────────────────────────────────────
        // These packages can NEVER be blocked regardless of user configuration.
        // Includes phone, SMS, emergency dialler, system UI, and UnPlug itself.
        val PERMANENT_WHITELIST: Set<String> = setOf(
            // Android telephony stack
            "com.android.phone",
            "com.android.server.telecom",
            // Stock diallers
            "com.android.dialer",
            "com.google.android.dialer",
            // OEM diallers (Samsung, OnePlus, Xiaomi, Oppo, Huawei…)
            "com.samsung.android.dialer",
            "com.oneplus.dialer",
            "com.miui.incallui",
            "com.coloros.incallui",
            "com.hisilicon.android.hiRMSvc",
            // Stock SMS / MMS
            "com.android.mms",
            "com.android.messaging",
            "com.google.android.apps.messaging",
            "com.samsung.android.messaging",
            "com.oneplus.mms",
            // System UI / launcher infrastructure
            "android",
            "com.android.systemui",
            "com.android.launcher",
            "com.android.launcher2",
            "com.android.launcher3",
            "com.google.android.apps.nexuslauncher",
            "com.samsung.android.app.launcher",
            // Emergency SOS
            "com.android.emergency",
        )
    }

    // Tracks the last forwarded package to debounce rapid window transitions
    private var lastInterceptedPkg: String? = null
    private var lastInterceptedAt:  Long    = 0L
    private val DEBOUNCE_MS = 1_500L

    // ── Lifecycle ─────────────────────────────────────────────────────────────

    override fun onServiceConnected() {
        BlockingStateRepository.init(applicationContext)

        // Programmatically set service info as a safety net in case the XML
        // config is not picked up (e.g. on first install before process restart).
        serviceInfo = AccessibilityServiceInfo().apply {
            eventTypes    = AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
            feedbackType  = AccessibilityServiceInfo.FEEDBACK_GENERIC
            flags         = AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
            notificationTimeout = 100L
        }
        Log.i(TAG, "UnPlug AccessibilityService connected")
    }

    override fun onInterrupt() {
        Log.w(TAG, "UnPlug AccessibilityService interrupted")
    }

    override fun onDestroy() {
        super.onDestroy()
        Log.i(TAG, "UnPlug AccessibilityService destroyed")
    }

    // ── Core event handler ────────────────────────────────────────────────────

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return

        val pkg = event.packageName?.toString() ?: return

        // Never interfere with UnPlug itself or the permanent whitelist
        if (pkg == packageName)        return
        if (pkg in PERMANENT_WHITELIST) return

        // Debounce: don't fire multiple times for the same transition
        val now = System.currentTimeMillis()
        if (pkg == lastInterceptedPkg && now - lastInterceptedAt < DEBOUNCE_MS) return

        evaluateBlock(pkg, now)
    }

    // ── Block evaluation ──────────────────────────────────────────────────────

    /**
     * Determines whether [pkg] should be blocked at [now] and, if so,
     * executes the redirect + JS notification.
     */
    private fun evaluateBlock(pkg: String, now: Long) {
        val repo = BlockingStateRepository

        // 1. Must have an active schedule config
        val config = repo.findActiveConfig(pkg) ?: return

        // 2. Must have an active session
        val session = repo.findActiveSession(pkg) ?: return

        // 3. Respect temp override (gentle mode pass-through)
        if (session.tempOverrideUntil > 0 && now < session.tempOverrideUntil) {
            Log.d(TAG, "[$pkg] gentle override active until ${session.tempOverrideUntil}")
            return
        }

        // ─ Block triggered ────────────────────────────────────────────────────
        lastInterceptedPkg = pkg
        lastInterceptedAt  = now

        val sessionEndTime = if (session.durationMs > 0L)
            session.startedAt + session.durationMs else 0L

        Log.i(TAG, "Blocking [$pkg] mode=${session.mode} sessionId=${session.id}")

        // 4. Notify React Native (if JS engine is alive – no-op otherwise)
        AppBlockingModule.notifyBlockedApp(
            packageName   = pkg,
            appName       = session.appName,
            mode          = session.mode,
            sessionId     = session.id,
            sessionEndTime = sessionEndTime,
        )

        // 5. Bring UnPlug to the foreground with blocking payload
        launchBlockingOverlay(
            blockedPkg     = pkg,
            appName        = session.appName,
            mode           = session.mode,
            sessionId      = session.id,
            sessionEndTime = sessionEndTime,
        )
    }

    // ── Intent launch ─────────────────────────────────────────────────────────

    /**
     * Launches (or resumes) the UnPlug app with a BLOCKING_OVERLAY action so
     * the React Native layer knows to present the correct screen.
     *
     * FLAG_ACTIVITY_SINGLE_TOP  →  calls onNewIntent if UnPlug is already on top.
     * FLAG_ACTIVITY_CLEAR_TOP   →  clears any tasks stacked on top of UnPlug.
     */
    private fun launchBlockingOverlay(
        blockedPkg: String,
        appName: String,
        mode: String,
        sessionId: String,
        sessionEndTime: Long,
    ) {
        val intent = packageManager
            .getLaunchIntentForPackage(packageName)
            ?.apply {
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK      or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP    or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
                )
                putExtra("unplug_action",        "BLOCKING_OVERLAY")
                putExtra("blocked_package",      blockedPkg)
                putExtra("blocked_app_name",     appName)
                putExtra("block_mode",           mode)
                putExtra("block_session_id",     sessionId)
                putExtra("block_session_end",    sessionEndTime)
            }

        if (intent != null) {
            startActivity(intent)
        } else {
            Log.e(TAG, "Could not build launch intent for $packageName")
        }
    }
}
