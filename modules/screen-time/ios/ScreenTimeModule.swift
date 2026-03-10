import ExpoModulesCore

// ─────────────────────────────────────────────────────────────────────────────
//  ScreenTimeModule  (iOS – stub)
// ─────────────────────────────────────────────────────────────────────────────
//
//  iOS does NOT expose per-app usage data through any public API that can be
//  called from a third-party app the same way Android's UsageStatsManager can.
//  Apple's Screen Time framework is gated behind:
//
//    1.  The FamilyControls entitlement
//        (com.apple.developer.family-controls)
//        — requires explicit approval from Apple via a request form at
//          developer.apple.com/contact/request/family-controls-distribution
//
//    2.  ManagedSettings / DeviceActivityReport (iOS 15+)
//        — DeviceActivityReport is a SwiftUI view extension that renders
//          usage data INSIDE a system-controlled widget; your app cannot
//          read the raw numbers.
//
//    3.  DeviceActivityMonitor (iOS 15+)
//        — A background extension (not an in-process call) that receives
//          callbacks when thresholds are crossed; raw totals are not exposed.
//
//  ┌──────────────────────────────────────────────────────────────────────────┐
//  │  HOW TO INTEGRATE SCREENTIME ON iOS IN A BARE EXPO WORKFLOW              │
//  ├──────────────────────────────────────────────────────────────────────────┤
//  │                                                                          │
//  │  Step 1 – Apply for the FamilyControls entitlement                      │
//  │    developer.apple.com/contact/request/family-controls-distribution     │
//  │    Approval is required; test builds with an internal provisioning       │
//  │    profile work without it.                                              │
//  │                                                                          │
//  │  Step 2 – Enable the capability in Xcode                                │
//  │    Target → Signing & Capabilities → "+ Capability" → Family Controls   │
//  │    This adds FamilyControls.framework and the entitlement automatically. │
//  │                                                                          │
//  │  Step 3 – Request device authorization (once per device)                │
//  │    import FamilyControls                                                 │
//  │    let center = AuthorizationCenter.shared                               │
//  │    try await center.requestAuthorization(for: .individual)               │
//  │                                                                          │
//  │  Step 4 – Add a DeviceActivity App Extension target                     │
//  │    File → New Target → Device Activity Report Extension                  │
//  │    This extension receives DeviceActivityData and can store totals in    │
//  │    a shared App Group container that the host app reads.                 │
//  │                                                                          │
//  │  Step 5 – Expose an App Group between the host and extension            │
//  │    Signing & Capabilities → App Groups → add group.com.yourapp.shared   │
//  │    The extension writes usage records (via Codable + UserDefaults) and   │
//  │    the host app reads them on demand.                                    │
//  │                                                                          │
//  │  Step 6 – Surface data back to React Native                             │
//  │    In this ScreenTimeModule, read the shared UserDefaults group and      │
//  │    return the records through getUsageForPeriod(). The JS service layer  │
//  │    (screenTimeService.ts) already handles the response shape.            │
//  │                                                                          │
//  │  Useful Apple docs:                                                      │
//  │    developer.apple.com/documentation/familycontrols                     │
//  │    developer.apple.com/documentation/deviceactivity                     │
//  │    developer.apple.com/documentation/managedsettings                    │
//  └──────────────────────────────────────────────────────────────────────────┘
//
//  Until the entitlement is granted, the JS service returns realistic mock
//  data on iOS so the UI can be developed and tested end-to-end. Toggle the
//  mock flag via screenTimeService.ts → FORCE_MOCK.
// ─────────────────────────────────────────────────────────────────────────────

public class ScreenTimeModule: Module {
    public func definition() -> ModuleDefinition {
        Name("ScreenTime")

        // FamilyControls authorization is asynchronous; always returns false
        // in the stub (real implementation: check AuthorizationCenter.shared.authorizationStatus)
        AsyncFunction("hasUsagePermission") { () -> Bool in
            return false
        }

        // No-op on iOS – direct users to grant Family Controls authorization
        // via the in-app requestAuthorization() call (Step 3 above).
        AsyncFunction("openUsageSettings") { () -> Void in
            // Real implementation: trigger AuthorizationCenter.shared.requestAuthorization(for:)
        }

        // Returns an empty array; screenTimeService.ts fills in mock data on iOS.
        AsyncFunction("getUsageForPeriod") { (_: String) -> [[String: Any]] in
            return []
        }
    }
}
