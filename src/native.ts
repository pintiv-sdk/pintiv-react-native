/**
 * The one way the JavaScript API reaches the native module. Without it (Expo Go, which can't load
 * native code, or an app not rebuilt since the package was added), every call does nothing, and a
 * development bundle warns once. Every call is caught: nothing pintiv does throws into the app.
 *
 * This version is iOS only: on Android there is no native module to look for, so every call does
 * nothing there, with no warning (as `@pintiv/capacitor` does without its native plugin).
 */
import { Platform } from 'react-native';
import type { Spec } from './specs/NativePintiv';
import NativePintiv from './specs/NativePintiv';

declare const __DEV__: boolean | undefined;

/** True in a development bundle (React Native's `__DEV__`); false when it isn't defined. */
export function isDevBundle(): boolean {
  try {
    return typeof __DEV__ !== 'undefined' && __DEV__ === true;
  } catch {
    return false;
  }
}

/**
 * Whether this version has its Android half (a native module in android/src/main). False: 0.1.0 is
 * iOS only, and its Android half comes in the next version. A test checks it agrees with
 * android/src/main.
 */
export const ANDROID_NATIVE_MODULE = false;

/** True on Android while this version has no Android half: no lookup, no module, no warning. */
export function isAndroidWithoutNative(): boolean {
  if (ANDROID_NATIVE_MODULE) return false;
  try {
    return Platform.OS === 'android';
  } catch {
    return false;
  }
}

/**
 * Logs in development bundles only, and only fixed messages: never a value the app passed (a
 * token, a context value, a screen name), so nothing personal reaches the console. Never on
 * Android while this version has no Android half: pintiv does nothing there, so it says nothing.
 */
export function debugWarn(message: string): void {
  if (!isDevBundle() || isAndroidWithoutNative()) return;
  try {
    // eslint-disable-next-line no-console
    console.warn(`[pintiv] ${message}`);
  } catch {
    // The console itself failed: nothing to do.
  }
}

export const MISSING_MODULE_WARNING =
  "pintiv's native module isn't in this build, so every Pintiv call does nothing. " +
  "Expo Go can't load it: use a development build (npx expo run:ios or EAS Build). " +
  'In a bare React Native app, rebuild the app after installing @pintiv/react-native.';

let warnedMissing = false;
let moduleOverride: Spec | null | undefined;

/**
 * The native module, or null without it (warning once, in a development bundle). On Android, while
 * this version has no Android half, null at once and silently: nothing is missing there by mistake.
 */
export function nativeModule(): Spec | null {
  if (isAndroidWithoutNative()) return null;
  let found: Spec | null;
  try {
    found = moduleOverride !== undefined ? moduleOverride : (NativePintiv ?? null);
  } catch {
    found = null;
  }
  if (found === null && !warnedMissing) {
    warnedMissing = true;
    debugWarn(MISSING_MODULE_WARNING);
  }
  return found;
}

/** Whether the native module is in this build (never on Android in this version). Never warns. */
export function hasNativeModule(): boolean {
  if (isAndroidWithoutNative()) return false;
  try {
    return (moduleOverride !== undefined ? moduleOverride : (NativePintiv ?? null)) !== null;
  } catch {
    return false;
  }
}

/** Calls the native module when it's there; drops any failure (a development bundle warns). */
export function callNative(name: string, call: (module: Spec) => void): void {
  const module = nativeModule();
  if (module === null) return;
  try {
    call(module);
  } catch {
    debugWarn(`${name} failed in the native module; dropped.`);
  }
}

/** Tests only: stands in for the native module (undefined: back to the real one) and resets the warning. */
export function setNativeModuleForTesting(module: Spec | null | undefined): void {
  moduleOverride = module;
  warnedMissing = false;
}
