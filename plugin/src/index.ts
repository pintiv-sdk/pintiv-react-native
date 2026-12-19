/**
 * The Expo config plugin of `@pintiv/react-native` (app.plugin.js), for `npx expo prebuild` and
 * development builds:
 *
 *   "plugins": [["@pintiv/react-native", { "returnUrlScheme": "com.example.app" }]]
 *
 * It adds the sign-in return URL (the Android intent filter for `PintivAuthRedirectActivity`, the
 * iOS URL scheme) when `returnUrlScheme` is given, and always the backup exclusion of the native
 * Android SDK's `pintiv_sdk.xml`. Nothing else. See transforms.ts for each change.
 *
 * This version is iOS only (its Android half comes in the next version): the plugin changes nothing
 * in android/ and warns nothing about it, so prebuild passes and the app declares no activity it
 * doesn't have. `ANDROID_NATIVE` turns the Android changes on with the Android half.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { ConfigPlugin } from '@expo/config-plugins';
import {
  PINTIV_BACKUP_RULES,
  PINTIV_DATA_EXTRACTION_RULES,
  backupRuleFiles,
  expoSchemes,
  returnUrlScheme,
  withAuthRedirectActivity,
  withAuthUrlType,
  withBackupRules,
  withDataExtractionExclusion,
  withFullBackupExclusion,
} from './transforms';
import type { PintivPluginOptions } from './transforms';

import type * as ExpoConfigPlugins from '@expo/config-plugins';

type ConfigPlugins = typeof ExpoConfigPlugins;

/** The app's own copy (Expo's `expo/config-plugins`), else the standalone package. */
function configPlugins(): ConfigPlugins {
  try {
    return require('expo/config-plugins') as ConfigPlugins;
  } catch {
    return require('@expo/config-plugins') as ConfigPlugins;
  }
}

const PACKAGE = '@pintiv/react-native';

/**
 * Whether this version has its Android half (a native module in android/src/main). False: 0.1.0 is
 * iOS only, so the plugin leaves android/ as it is. A test checks it agrees with android/src/main.
 */
export const ANDROID_NATIVE = false;

/** The plugin, with its Android changes (`android` true) or without them. */
export const createWithPintiv = (android: boolean): ConfigPlugin<PintivPluginOptions | void> => (config, options) => {
  const { AndroidConfig, WarningAggregator, XML, withAndroidManifest, withFinalizedMod, withInfoPlist } = configPlugins();
  const scheme = returnUrlScheme(options ?? undefined);

  if (scheme === null) {
    const why = 'No returnUrlScheme: sign-in for updates offers the emailed code only. Add the scheme of the return URL set in pintiv to the plugin\'s options to offer Google (and Apple on iOS).';
    if (android) WarningAggregator.addWarningAndroid(PACKAGE, why);
    WarningAggregator.addWarningIOS(PACKAGE, why);
  } else if (android && [...expoSchemes(config.scheme), ...expoSchemes(config.android?.scheme)].includes(scheme)) {
    WarningAggregator.addWarningAndroid(
      PACKAGE,
      `returnUrlScheme "${scheme}" is also the app's Expo scheme: Android would ask which activity opens ${scheme}://pintiv-auth. Use a scheme of its own (for example the package name) in pintiv's return URL.`,
    );
  }

  // iOS: the return URL's scheme as one of the app's URL types.
  if (scheme !== null) {
    config = withInfoPlist(config, (c) => {
      c.modResults = withAuthUrlType(c.modResults, scheme, c.ios?.bundleIdentifier);
      return c;
    });
  }
  if (!android) return config;

  // Android: the return URL's intent filter, and pintiv's backup rules when the app names none.
  config = withAndroidManifest(config, (c) => {
    let manifest = c.modResults;
    if (scheme !== null) manifest = withAuthRedirectActivity(manifest, scheme);
    c.modResults = withBackupRules(manifest).manifest;
    return c;
  });

  // Android, after every other plugin: the rule files the final manifest names get the exclusion
  // (pintiv's own, or the app's, extended).
  config = withFinalizedMod(config, [
    'android',
    async (c) => {
      const projectRoot = c.modRequest.platformProjectRoot;
      const manifestPath = await AndroidConfig.Paths.getAndroidManifestAsync(c.modRequest.projectRoot);
      const manifest = await AndroidConfig.Manifest.readAndroidManifestAsync(manifestPath);
      const files = backupRuleFiles(manifest);
      const resXml = path.join(projectRoot, 'app', 'src', 'main', 'res', 'xml');
      const update = async (name: string | null, ours: string, change: (xml: never) => object): Promise<void> => {
        if (name === null) return;
        const file = path.join(resXml, `${name}.xml`);
        if (!fs.existsSync(file) && name !== ours) {
          WarningAggregator.addWarningAndroid(
            PACKAGE,
            `The manifest names @xml/${name}, which isn't in the app's res/xml: add <exclude domain="sharedpref" path="pintiv_sdk.xml" /> to it yourself (see the README's backups section).`,
          );
          return;
        }
        const xml = fs.existsSync(file) ? await XML.readXMLAsync({ path: file }) : null;
        fs.mkdirSync(resXml, { recursive: true });
        await XML.writeXMLAsync({ path: file, xml: change(xml as never) });
      };
      await update(files.fullBackupContent, PINTIV_BACKUP_RULES, withFullBackupExclusion);
      await update(files.dataExtractionRules, PINTIV_DATA_EXTRACTION_RULES, withDataExtractionExclusion);
      return c;
    },
  ]);
  return config;
};

const pkg = { name: PACKAGE, version: '0.1.0' };

export default configPlugins().createRunOncePlugin(createWithPintiv(ANDROID_NATIVE), pkg.name, pkg.version);
