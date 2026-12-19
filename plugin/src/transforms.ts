/**
 * What the Expo config plugin changes, as pure functions over the parsed files (the plugin in
 * index.ts reads and writes them; the tests call these directly):
 *  - the sign-in return URL: the Android intent filter that routes `<scheme>://pintiv-auth` to the
 *    native SDK's `PintivAuthRedirectActivity`, and the iOS URL type for `<scheme>`;
 *  - the backup exclusion for the native Android SDK's `shared_prefs/pintiv_sdk.xml` (its encrypted
 *    session token): the app's backup rules, or pintiv's own when the app has none.
 * Nothing else.
 */
import type { AndroidConfig, InfoPlist } from '@expo/config-plugins';

type AndroidManifest = AndroidConfig.Manifest.AndroidManifest;
type XMLObject = { [key: string]: unknown };

export const AUTH_ACTIVITY = 'dev.pintiv.feedback.net.PintivAuthRedirectActivity';
export const AUTH_HOST = 'pintiv-auth';
export const PREFS_FILE = 'pintiv_sdk.xml';
export const PINTIV_BACKUP_RULES = 'pintiv_backup_rules';
export const PINTIV_DATA_EXTRACTION_RULES = 'pintiv_data_extraction_rules';

export interface PintivPluginOptions {
  /**
   * The scheme of the project's return URL in pintiv's dashboard (`com.example.app` for
   * `com.example.app://pintiv-auth`). Without it, sign-in for updates offers the emailed code only.
   */
  returnUrlScheme?: string;
}

const SCHEME = /^[a-z][a-z0-9+.-]*$/;
const WEB_SCHEMES = new Set(['http', 'https', 'file', 'content', 'data', 'javascript', 'intent', 'mailto', 'tel', 'sms']);

/** The checked scheme, null when none is given; throws (failing prebuild, never the app) on a wrong one. */
export function returnUrlScheme(options: PintivPluginOptions | undefined | null): string | null {
  const value = options?.returnUrlScheme;
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !SCHEME.test(value) || value.length > 100) {
    throw new Error(
      `@pintiv/react-native: returnUrlScheme must be a custom URL scheme in lowercase (letters, digits, "+", "-" or "."; starting with a letter), such as "com.example.app"; got ${JSON.stringify(value)}.`,
    );
  }
  if (WEB_SCHEMES.has(value)) {
    throw new Error(`@pintiv/react-native: returnUrlScheme must be your app's own custom scheme, not "${value}".`);
  }
  return value;
}

/** The app's own Expo `scheme`s (a string or a list). */
export function expoSchemes(scheme: unknown): string[] {
  if (typeof scheme === 'string') return [scheme];
  if (Array.isArray(scheme)) return scheme.filter((s): s is string => typeof s === 'string');
  return [];
}

// --- Android: the sign-in return URL -------------------------------------------------------------

function isPintivAuthFilter(filter: unknown): boolean {
  const data = (filter as { data?: { $?: Record<string, string> }[] } | null)?.data;
  return Array.isArray(data) && data.some((d) => d?.$?.['android:host'] === AUTH_HOST);
}

/**
 * Declares `PintivAuthRedirectActivity` (exported, replacing the library's unexported declaration)
 * with one intent filter for `<scheme>://pintiv-auth`. Run again, it replaces its own filter.
 */
export function withAuthRedirectActivity(manifest: AndroidManifest, scheme: string): AndroidManifest {
  const root = manifest.manifest as AndroidManifest['manifest'] & { $: Record<string, string> };
  root.$ = root.$ ?? {};
  root.$['xmlns:tools'] = root.$['xmlns:tools'] ?? 'http://schemas.android.com/tools';
  const application = manifest.manifest.application?.[0];
  if (application === undefined) throw new Error('@pintiv/react-native: the AndroidManifest has no <application>.');
  const activities = (application.activity ?? []) as unknown as XMLObject[];
  let activity = activities.find((a) => (a.$ as Record<string, string> | undefined)?.['android:name'] === AUTH_ACTIVITY);
  if (activity === undefined) {
    activity = { $: { 'android:name': AUTH_ACTIVITY } };
    activities.push(activity);
  }
  const attributes = activity.$ as Record<string, string>;
  attributes['android:exported'] = 'true';
  const replaced = new Set((attributes['tools:replace'] ?? '').split(',').map((s) => s.trim()).filter(Boolean));
  replaced.add('android:exported');
  attributes['tools:replace'] = Array.from(replaced).join(',');
  const filters = (Array.isArray(activity['intent-filter']) ? activity['intent-filter'] : []) as unknown[];
  activity['intent-filter'] = [
    ...filters.filter((f) => !isPintivAuthFilter(f)),
    {
      action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
      category: [
        { $: { 'android:name': 'android.intent.category.DEFAULT' } },
        { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
      ],
      data: [{ $: { 'android:scheme': scheme, 'android:host': AUTH_HOST } }],
    },
  ];
  application.activity = activities as unknown as typeof application.activity;
  return manifest;
}

// --- Android: backup -----------------------------------------------------------------------------

export interface BackupRuleFiles {
  /** The `res/xml` file names (no extension) to write or extend; none when the app turns backup off. */
  fullBackupContent: string | null;
  dataExtractionRules: string | null;
}

/** `@xml/name` → `name`; anything else (another resource type, `false`) → null. */
function xmlResourceName(value: string | undefined): string | null {
  const match = /^@xml\/([a-z0-9_]+)$/.exec(value ?? '');
  return match?.[1] ?? null;
}

/**
 * Points `<application>` at pintiv's backup rules when it names none (neither
 * `fullBackupContent` nor `dataExtractionRules`), and says which rule files the finalized step
 * must write or extend: only the ones the app names, when it names any. An app with `android:allowBackup="false"` backs nothing
 * up: nothing changes.
 */
export function withBackupRules(manifest: AndroidManifest): { manifest: AndroidManifest; files: BackupRuleFiles } {
  const application = manifest.manifest.application?.[0] as { $?: Record<string, string> } | undefined;
  if (application === undefined) throw new Error('@pintiv/react-native: the AndroidManifest has no <application>.');
  application.$ = application.$ ?? {};
  const attributes = application.$;
  if (attributes['android:allowBackup'] === 'false') return { manifest, files: { fullBackupContent: null, dataExtractionRules: null } };
  // Only when the app names neither: on Android 12 and later dataExtractionRules replaces
  // fullBackupContent, so adding one beside the app's other would drop the app's own rules.
  if (attributes['android:fullBackupContent'] === undefined && attributes['android:dataExtractionRules'] === undefined) {
    attributes['android:fullBackupContent'] = `@xml/${PINTIV_BACKUP_RULES}`;
    attributes['android:dataExtractionRules'] = `@xml/${PINTIV_DATA_EXTRACTION_RULES}`;
  }
  return { manifest, files: backupRuleFiles(manifest) };
}

/** The rule files the manifest names (as the manifest on disk says, after every plugin ran). */
export function backupRuleFiles(manifest: AndroidManifest): BackupRuleFiles {
  const attributes = (manifest.manifest.application?.[0] as { $?: Record<string, string> } | undefined)?.$ ?? {};
  if (attributes['android:allowBackup'] === 'false') return { fullBackupContent: null, dataExtractionRules: null };
  return {
    fullBackupContent: xmlResourceName(attributes['android:fullBackupContent']),
    dataExtractionRules: xmlResourceName(attributes['android:dataExtractionRules']),
  };
}

const EXCLUDE = { $: { domain: 'sharedpref', path: PREFS_FILE } };

function hasExclude(section: XMLObject): boolean {
  const excludes = section.exclude;
  return Array.isArray(excludes) && excludes.some((e) => {
    const a = (e as { $?: Record<string, string> } | null)?.$;
    return a?.domain === 'sharedpref' && a.path === PREFS_FILE;
  });
}

function addExclude(section: XMLObject): void {
  if (hasExclude(section)) return;
  const excludes: unknown = section.exclude;
  section.exclude = [...(Array.isArray(excludes) ? (excludes as unknown[]) : []), EXCLUDE];
}

/** `res/xml/<fullBackupContent>.xml` (Android 11 and earlier), with pintiv's exclusion: a new file, or the app's extended. */
export function withFullBackupExclusion(xml: XMLObject | null): XMLObject {
  const doc: XMLObject = xml ?? {};
  let content = doc['full-backup-content'];
  if (typeof content !== 'object' || content === null) {
    content = {};
    doc['full-backup-content'] = content;
  }
  addExclude(content as XMLObject);
  return doc;
}

/** `res/xml/<dataExtractionRules>.xml` (Android 12 and later): the exclusion in cloud backup and device transfer. */
export function withDataExtractionExclusion(xml: XMLObject | null): XMLObject {
  const doc: XMLObject = xml ?? {};
  let rules = doc['data-extraction-rules'];
  if (typeof rules !== 'object' || rules === null) {
    rules = {};
    doc['data-extraction-rules'] = rules;
  }
  const r = rules as XMLObject;
  for (const name of ['cloud-backup', 'device-transfer']) {
    const sections = r[name];
    // An empty element parses as '' (or isn't there): make it an element pintiv's exclusion goes in.
    const list = (Array.isArray(sections) && sections.length > 0 ? sections : [{}]).map((s: unknown) =>
      typeof s === 'object' && s !== null ? (s as XMLObject) : {},
    );
    r[name] = list;
    for (const section of list) addExclude(section);
  }
  return doc;
}

// --- iOS: the sign-in return URL -----------------------------------------------------------------

/** Adds a URL type for `<scheme>` to Info.plist, unless one already lists it. */
export function withAuthUrlType(infoPlist: InfoPlist, scheme: string, bundleIdentifier: string | undefined): InfoPlist {
  const existing: unknown = infoPlist.CFBundleURLTypes;
  const types = (Array.isArray(existing) ? [...(existing as unknown[])] : []) as NonNullable<InfoPlist['CFBundleURLTypes']>;
  const listed = types.some((t) => Array.isArray(t?.CFBundleURLSchemes) && t.CFBundleURLSchemes.includes(scheme));
  if (!listed) {
    types.push({ CFBundleURLName: `${bundleIdentifier ?? scheme}.pintiv-auth`, CFBundleURLSchemes: [scheme] });
  }
  infoPlist.CFBundleURLTypes = types;
  return infoPlist;
}
