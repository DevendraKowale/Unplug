/**
 * Expo Config Plugin – withAppBlocking
 *
 * Applied during `expo prebuild` (CNG / bare workflow).  Performs three tasks:
 *
 * 1.  Injects string resources used by the AccessibilityService declaration
 *     (label + description shown in Settings → Accessibility).
 *
 * 2.  Ensures the AccessibilityService <service> entry exists in
 *     AndroidManifest.xml (redundant if the module's own manifest is merged
 *     correctly, but serves as a reliable safety net).
 *
 * 3.  Adds the <queries> block so Android 11+ package visibility rules allow
 *     UnPlug to inspect foreground package names.
 *
 * Usage – app.json:
 *   "plugins": ["./modules/app-blocking/plugin/withAppBlocking"]
 */

import {
  type ConfigPlugin,
  withAndroidManifest,
  withStringsXml,
  AndroidConfig,
} from '@expo/config-plugins';

// ── String resources ──────────────────────────────────────────────────────────

const withAccessibilityStrings: ConfigPlugin = (config) =>
  withStringsXml(config, (mod) => {
    const strings = mod.modResults.resources.string ?? [];

    const upsert = (name: string, value: string) => {
      if (!strings.find((s: any) => s.$.name === name)) {
        strings.push({ $: { name }, _: value });
      }
    };

    upsert(
      'accessibility_service_label',
      'UnPlug App Blocker',
    );
    upsert(
      'accessibility_service_description',
      'Detects when a blocked app opens and gently redirects you back to UnPlug.',
    );

    mod.modResults.resources.string = strings;
    return mod;
  });

// ── Manifest: <queries> for package visibility (Android 11+) ─────────────────

const withPackageVisibility: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;

    // <queries> must be a direct child of <manifest>
    if (!manifest.queries) manifest.queries = [];
    const queries = manifest.queries as Array<{ intent?: any[] }>;

    const hasActionMain = queries.some((q) =>
      q.intent?.some(
        (i: any) =>
          i.action?.[0]?.['$']?.['android:name'] === 'android.intent.action.MAIN',
      ),
    );

    if (!hasActionMain) {
      queries.push({
        intent: [
          {
            action: [{ $: { 'android:name': 'android.intent.action.MAIN' } }],
            category: [{ $: { 'android:name': 'android.intent.category.LAUNCHER' } }],
          },
        ],
      });
    }

    manifest.queries = queries;
    return mod;
  });

// ── Manifest: AccessibilityService safety-net entry ───────────────────────────

const withAccessibilityServiceManifest: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplication(mod.modResults);
    if (!app) return mod;

    const services: any[] = app.service ?? [];
    const svcName = '.UnPlugAccessibilityService';

    if (!services.find((s) => s.$?.['android:name'] === svcName)) {
      services.push({
        $: {
          'android:name':        svcName,
          'android:label':       '@string/accessibility_service_label',
          'android:description': '@string/accessibility_service_description',
          'android:permission':  'android.permission.BIND_ACCESSIBILITY_SERVICE',
          'android:exported':    'true',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } },
            ],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name':     'android.accessibilityservice',
              'android:resource': '@xml/accessibility_service_config',
            },
          },
        ],
      });
    }

    app.service = services;
    return mod;
  });

// ── Composite export ──────────────────────────────────────────────────────────

const withAppBlocking: ConfigPlugin = (config) => {
  config = withAccessibilityStrings(config);
  config = withPackageVisibility(config);
  config = withAccessibilityServiceManifest(config);
  return config;
};

export default withAppBlocking;
