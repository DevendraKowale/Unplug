/**
 * Expo Config Plugin – withScreenTimePermission
 *
 * Adds the PACKAGE_USAGE_STATS permission to AndroidManifest.xml during
 * `expo prebuild` (CNG / bare workflow).
 *
 * This is a "protected" permission: declaring it in the manifest is required
 * but not sufficient. The user must also grant "Usage access" manually in:
 *   Settings → Apps → Special app access → Usage access → <Your App>
 *
 * Call screenTimeService.hasUsagePermission() at runtime to check the current
 * state and screenTimeService.openUsageSettings() to deep-link there.
 */

import {
  type ConfigPlugin,
  withAndroidManifest,
  AndroidConfig,
} from '@expo/config-plugins';

const { addUsesPermission } = AndroidConfig.Permissions;

const withScreenTimePermission: ConfigPlugin = (config) =>
  withAndroidManifest(config, (mod) => {
    // PACKAGE_USAGE_STATS is a signature/appop-level permission.
    // The tools:ignore suppresses the lint warning about protected permissions.
    const manifest = mod.modResults;

    // Ensure <manifest> attributes include the tools namespace
    if (!manifest.manifest.$['xmlns:tools']) {
      manifest.manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    // Add the permission node if not already present
    const existing = (manifest.manifest['uses-permission'] ?? []) as Array<{
      $: Record<string, string>;
    }>;

    const alreadyDeclared = existing.some(
      (p) => p.$['android:name'] === 'android.permission.PACKAGE_USAGE_STATS'
    );

    if (!alreadyDeclared) {
      existing.push({
        $: {
          'android:name': 'android.permission.PACKAGE_USAGE_STATS',
          'tools:ignore': 'ProtectedPermissions',
        },
      });
      manifest.manifest['uses-permission'] = existing;
    }

    return mod;
  });

export default withScreenTimePermission;
