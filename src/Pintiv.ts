/**
 * `Pintiv`: the React Native API, mirroring the iOS and Android SDKs' public calls. Every call goes
 * to the native module (src/native.ts) and returns at once: it never throws, never waits and draws
 * nothing in JavaScript (every screen is the native SDKs'). Without the native module (Expo Go) each
 * call does nothing. Values are checked and bounded here before they cross to native code; a value
 * of the wrong type is dropped (a development bundle warns, without the value).
 */
import { rememberScreen } from './screenState';
import { processColor } from 'react-native';
import type { ColorValue } from 'react-native';
import { addEventListener } from './events';
import type { PintivEventListener, PintivSubscription } from './events';
import { callNative, debugWarn, hasNativeModule, isDevBundle } from './native';
import type { PintivViewRef } from './refs';
import { viewTag } from './refs';
import { trackScreens } from './screens';
import type { NavigationRefLike, PintivScreenTrackingOptions } from './screens';
import type { NativeTheme } from './specs/NativePintiv';
import { SDK_VERSION } from './version';

/** pintiv's server: `production` (the default, https://api.pintiv.com) or `staging` (https://staging.api.pintiv.com). */
export type PintivApiHost = 'production' | 'staging';

export interface PintivConfigureOptions {
  /** The project key from pintiv's dashboard: a sandbox key (`pk_test_…`) while you integrate. */
  projectKey: string;
  /** The server, `production` by default. Each server has its own projects and keys. */
  apiHost?: PintivApiHost;
  /** pintiv's few haptic moments (a pin dropping, feedback sent). On by default. */
  haptics?: boolean;
  /** pintiv's anonymous counts of its own feedback flow. On by default. */
  usageAnalytics?: boolean;
}

export interface PintivFeedbackOptions {
  /** The Send feedback button: pin mode spreads from it, or pintiv's pin flies from it. */
  from?: PintivViewRef;
  /** The button's name (1 to 40 letters, digits, `_`, `-` or `.`), so pintiv's dashboard sets it apart. */
  placement?: string;
}

export interface PintivFromOptions {
  /** The control it starts from. */
  from?: PintivViewRef;
}

/**
 * pintiv's colors: color strings (`'#006A60'`, `'rgb(0, 106, 96)'`, a named color) or numbers.
 * `PlatformColor` and `DynamicColorIOS` aren't taken. Each one left out, or not a color, keeps pintiv's default.
 */
export interface PintivTheme {
  primary?: ColorValue;
  onPrimary?: ColorValue;
  primaryContainer?: ColorValue;
  onPrimaryContainer?: ColorValue;
  surface?: ColorValue;
  onSurface?: ColorValue;
  onSurfaceVariant?: ColorValue;
  surfaceContainer?: ColorValue;
  outline?: ColorValue;
  outlineVariant?: ColorValue;
  inverseSurface?: ColorValue;
  onInverseSurface?: ColorValue;
  errorContainer?: ColorValue;
  onErrorContainer?: ColorValue;
  /** How much the frozen screenshot is dimmed, 0 to 1. */
  screenshotDim?: number;
}

/** The longest key sent: real keys are far shorter. */
export const MAX_PROJECT_KEY_LENGTH = 256;
/** The longest placement name passed on (the native SDKs take 1 to 40 characters and check the rest). */
export const MAX_PLACEMENT_LENGTH = 40;
/** Screen names: at most this many characters, and this many excluded screens. */
export const MAX_SCREEN_NAME_LENGTH = 100;
export const MAX_EXCLUDED_SCREENS = 100;
/** Context: at most this many pairs, each key and value at most this many characters. */
export const MAX_CONTEXT_ENTRIES = 20;
export const MAX_CONTEXT_LENGTH = 100;
/**
 * The most pairs passed on: a bound on what crosses to native code. The native SDKs keep 20 of them,
 * by their own rule (iOS: the first 20 keys in order), so JavaScript doesn't pick which.
 */
export const MAX_CONTEXT_PAIRS_SENT = 100;
/** A string's length as the native SDKs and the server count it: in Unicode code points. */
function codePoints(text: string): number {
  let n = 0;
  for (const _ of text) n += 1;
  return n;
}
/** The longest identity token passed on (a JWT is far shorter). */
export const MAX_TOKEN_LENGTH = 16_384;

const THEME_COLORS = [
  'primary',
  'onPrimary',
  'primaryContainer',
  'onPrimaryContainer',
  'surface',
  'onSurface',
  'onSurfaceVariant',
  'surfaceContainer',
  'outline',
  'outlineVariant',
  'inverseSurface',
  'onInverseSurface',
  'errorContainer',
  'onErrorContainer',
] as const;

function optionalBoolean(value: unknown, name: string): boolean | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value;
  debugWarn(`configure: ${name} must be true or false; left as it was.`);
  return null;
}

/** A screen name as sent: a non-empty string, cut to 100 characters; anything else is none. */
function screenName(name: unknown): string | null {
  if (typeof name !== 'string' || name.length === 0) return null;
  return name.slice(0, MAX_SCREEN_NAME_LENGTH);
}

/** The options object of a call, or an empty one (a call with no options, or with the wrong type). */
function optionsOf<T extends object>(options: T | undefined | null): Partial<T> {
  return typeof options === 'object' && options !== null ? options : {};
}

function configure(options: PintivConfigureOptions): void {
  const o = optionsOf(options);
  const key = o.projectKey;
  if (typeof key !== 'string' || key.length === 0 || key.length > MAX_PROJECT_KEY_LENGTH) {
    debugWarn('configure needs { projectKey }, the project key from pintiv (pk_test_…); ignored.');
    return;
  }
  let apiHost: PintivApiHost = 'production';
  if (o.apiHost === 'staging') apiHost = 'staging';
  else if (o.apiHost !== undefined && o.apiHost !== 'production') debugWarn("configure: apiHost is 'production' or 'staging'; using 'production'.");
  const haptics = optionalBoolean(o.haptics, 'haptics');
  const usageAnalytics = optionalBoolean(o.usageAnalytics, 'usageAnalytics');
  callNative('configure', (m) =>
    m.configure({
      projectKey: key,
      apiHost,
      haptics,
      usageAnalytics,
      wrapperVersion: SDK_VERSION,
      devBundle: isDevBundle(),
    }),
  );
}

function feedback(options?: PintivFeedbackOptions): void {
  const o = optionsOf(options);
  let placement: string | null = null;
  if (typeof o.placement === 'string' && o.placement.length > 0) {
    if (o.placement.length <= MAX_PLACEMENT_LENGTH) placement = o.placement;
    else debugWarn('feedback: placement is 1 to 40 characters; this button follows the default.');
  }
  const tag = viewTag(o.from);
  callNative('feedback', (m) => m.feedback(tag, placement));
}

function open(): void {
  callNative('open', (m) => m.open());
}

function pinHere(options?: PintivFromOptions): void {
  const tag = viewTag(optionsOf(options).from);
  callNative('pinHere', (m) => m.pinHere(tag));
}

function pointOut(options?: PintivFromOptions): void {
  const tag = viewTag(optionsOf(options).from);
  callNative('pointOut', (m) => m.pointOut(tag));
}

function setFloatingButtonEnabled(enabled: boolean): void {
  if (typeof enabled !== 'boolean') return debugWarn('setFloatingButtonEnabled needs true or false; ignored.');
  callNative('setFloatingButtonEnabled', (m) => m.setFloatingButtonEnabled(enabled));
}

function setEnabled(enabled: boolean): void {
  if (typeof enabled !== 'boolean') return debugWarn('setEnabled needs true or false; ignored.');
  callNative('setEnabled', (m) => m.setEnabled(enabled));
}

function setHoldsPrompts(held: boolean): void {
  if (typeof held !== 'boolean') return debugWarn('setHoldsPrompts needs true or false; ignored.');
  callNative('setHoldsPrompts', (m) => m.setHoldsPrompts(held));
}

/** A color as a signed 32-bit ARGB integer, or null (left out, or not a color React Native knows). */
function argb(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  try {
    const processed: unknown = processColor(value as ColorValue);
    return typeof processed === 'number' && Number.isFinite(processed) ? processed | 0 : null;
  } catch {
    return null;
  }
}

function setTheme(theme: PintivTheme): void {
  const t = optionsOf(theme);
  const native: NativeTheme = {};
  for (const key of THEME_COLORS) {
    const color = argb(t[key]);
    if (color !== null) native[key] = color;
    else if (t[key] !== undefined && t[key] !== null) debugWarn(`setTheme: ${key} isn't a color; pintiv's default is kept.`);
  }
  const dim = t.screenshotDim;
  if (typeof dim === 'number' && Number.isFinite(dim)) native.screenshotDim = Math.min(1, Math.max(0, dim));
  callNative('setTheme', (m) => m.setTheme(native));
}

function excludeScreens(names: readonly string[]): void {
  if (!Array.isArray(names)) return debugWarn('excludeScreens needs an array of screen names; ignored.');
  const list: string[] = [];
  for (const name of names as unknown[]) {
    const kept = screenName(name);
    if (kept !== null && !list.includes(kept)) list.push(kept);
    if (list.length >= MAX_EXCLUDED_SCREENS) break;
  }
  callNative('excludeScreens', (m) => m.excludeScreens(list));
}

function setScreen(name: string | null): void {
  const kept = screenName(name);
  rememberScreen(kept);
  callNative('setScreen', (m) => m.setScreen(kept));
}

function identify(token: string | null): void {
  let kept: string | null = null;
  if (typeof token === 'string' && token.length > 0) {
    if (token.length > MAX_TOKEN_LENGTH) return debugWarn('identify: the token is too long to be an identity token; ignored.');
    kept = token;
  } else if (token !== null && token !== undefined && token !== '') {
    return debugWarn('identify needs a token string, or null to forget it; ignored.');
  }
  callNative('identify', (m) => m.identify(kept));
}

function setContext(context: Readonly<Record<string, string>> | null): void {
  const pairs: Record<string, string> = {};
  if (typeof context === 'object' && context !== null && !Array.isArray(context)) {
    let count = 0;
    for (const [key, value] of Object.entries(context as Record<string, unknown>)) {
      if (count >= MAX_CONTEXT_PAIRS_SENT) break;
      if (key.length === 0 || codePoints(key) > MAX_CONTEXT_LENGTH) continue;
      if (typeof value !== 'string' || codePoints(value) > MAX_CONTEXT_LENGTH) continue;
      pairs[key] = value;
      count += 1;
    }
  } else if (context !== null && context !== undefined) {
    return debugWarn('setContext needs an object of string keys and values; ignored.');
  }
  callNative('setContext', (m) => m.setContext(pairs));
}

function reset(): void {
  callNative('reset', (m) => m.reset());
}

/** The intro tour. */
export interface PintivTour {
  /** Points the first tip at your own Send feedback button (held weakly); null clears it. */
  anchor(ref: PintivViewRef): void;
  /** Shows the pin mode tips again, the next time pin mode opens. */
  show(): void;
}

const tour: PintivTour = {
  anchor(ref: PintivViewRef): void {
    const tag = viewTag(ref);
    callNative('tour.anchor', (m) => m.tourAnchor(tag));
  },
  show(): void {
    callNative('tour.show', (m) => m.tourShow());
  },
};

export interface PintivApi {
  /** This package's version. */
  readonly version: string;
  /** Whether pintiv's native module is in this build (false in Expo Go): without it every call does nothing. */
  isAvailable(): boolean;
  /** Stores the project key and settings: no capture, no request, no file in the call. Call it once, early. */
  configure(options: PintivConfigureOptions): void;
  /** From every Send feedback button: what it does is set in pintiv's dashboard, with no app update. */
  feedback(options?: PintivFeedbackOptions): void;
  /** `feedback()` with no button and no name. */
  open(): void;
  /** Pin mode on this screen straight away (fixed: `feedback` lets the dashboard decide). */
  pinHere(options?: PintivFromOptions): void;
  /** "Go to the screen" straight away, with no sheet (fixed: `feedback` lets the dashboard decide). */
  pointOut(options?: PintivFromOptions): void;
  /** pintiv's own draggable button on every screen. Off by default. */
  setFloatingButtonEnabled(enabled: boolean): void;
  /** False turns pintiv off: feedback does nothing, the floating button hides, nothing saved is sent. True by default. */
  setEnabled(enabled: boolean): void;
  /**
   * True holds what pintiv shows on its own ("Is this fixed for you?", the where-to-find tip, the screenshot feedback
   * prompt, the "saved feedback sent" pill) around a purchase or onboarding screen; false lets go. What the person opens still
   * opens. False by default, for this launch only (never kept); it can be set before `configure`.
   */
  setHoldsPrompts(held: boolean): void;
  /** pintiv's colors, from the next open. */
  setTheme(theme: PintivTheme): void;
  readonly tour: PintivTour;
  /** The screens where pintiv never takes a screenshot (feedback there is text-only); replaces the list. */
  excludeScreens(names: readonly string[]): void;
  /** The screen on show (null for none): pins, Review a build and "where people get stuck" use it. */
  setScreen(name: string | null): void;
  /** Your signed-in user's identity token, made by your backend (null forgets it). Kept in memory only. */
  identify(token: string | null): void;
  /** Key-value context for each new feedback: at most 20 pairs, 100 characters each. No personal data. */
  setContext(context: Readonly<Record<string, string>> | null): void;
  /** When your user signs out: separates the next person from this one. */
  reset(): void;
  /** Listens to pintiv's events (counts and short labels only). */
  addEventListener(listener: PintivEventListener): PintivSubscription;
  /** Calls `setScreen` on every route change of a React Navigation or Expo Router container; returns a stop function. */
  trackScreens(navigationRef: NavigationRefLike, options?: PintivScreenTrackingOptions): () => void;
}

export const Pintiv: PintivApi = {
  version: SDK_VERSION,
  isAvailable: () => hasNativeModule(),
  configure,
  feedback,
  open,
  pinHere,
  pointOut,
  setFloatingButtonEnabled,
  setEnabled,
  setHoldsPrompts,
  setTheme,
  tour,
  excludeScreens,
  setScreen,
  identify,
  setContext,
  reset,
  addEventListener,
  trackScreens,
};
