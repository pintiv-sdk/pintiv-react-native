/**
 * The Turbo Module's spec: the contract between the JavaScript API (src/Pintiv.ts) and the native
 * halves (the iOS module over pintiv's iOS SDK, the Android module over `com.pintiv:pintiv`).
 * React Native's codegen reads this file (package.json's codegenConfig, `jsSrcsDir`) and makes the
 * native interfaces both halves implement, under the name `Pintiv`.
 *
 * Every method is synchronous and returns nothing: the native side stores the value or schedules
 * the work on its own threads (UI work on the main thread's next turn) and returns at once. It never
 * throws into JavaScript and never blocks: a failure is dropped (debug builds log it). JavaScript
 * calls these only through src/native.ts, which catches anything that still throws.
 *
 * Creating the module costs nothing and can't fail (it is created when the bundle loads, at
 * launch): the native SDK is first touched in `configure`, which only stores settings.
 *
 * Views are passed as React tags (`findNodeHandle` of the component's ref), -1 for none: the native
 * side resolves the tag to its view on the main thread, and a tag with no view counts as none.
 */
import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

/** `configure`'s options, as the JavaScript API checked them. */
export type NativeConfigureOptions = {
  /** The project key (a sandbox `pk_test_…` key or a live one), not checked here: the native SDK checks it. */
  projectKey: string;
  /** `production` or `staging`: the native SDK's API host enum. Anything else is `production`. */
  apiHost: string;
  /** Unset keeps the native default (on), or what an earlier configure said. */
  haptics?: boolean | null;
  /** Unset keeps the native default (on), or what an earlier configure said. */
  usageAnalytics?: boolean | null;
  /**
   * This package's version (src/version.ts), so the native SDK identifies the React Native SDK
   * to pintiv's server beside its own version (parts 2 and 3 send it as the server's contract says).
   */
  wrapperVersion: string;
  /**
   * True when the JavaScript is a development bundle (`__DEV__`): React Native's dev menu owns the
   * shake gesture, so the native SDK's shake to report stays off while it is true. Release bundles
   * follow the project's Shake setting.
   */
  devBundle: boolean;
};

/**
 * `setTheme`'s colors, each a 32-bit ARGB color as a signed integer (`processColor`'s value, `| 0`),
 * and `screenshotDim` from 0 to 1. A color left out keeps the native SDK's default.
 */
export type NativeTheme = {
  primary?: CodegenTypes.Int32 | null;
  onPrimary?: CodegenTypes.Int32 | null;
  primaryContainer?: CodegenTypes.Int32 | null;
  onPrimaryContainer?: CodegenTypes.Int32 | null;
  surface?: CodegenTypes.Int32 | null;
  onSurface?: CodegenTypes.Int32 | null;
  onSurfaceVariant?: CodegenTypes.Int32 | null;
  surfaceContainer?: CodegenTypes.Int32 | null;
  outline?: CodegenTypes.Int32 | null;
  outlineVariant?: CodegenTypes.Int32 | null;
  inverseSurface?: CodegenTypes.Int32 | null;
  /** iOS `onInverseSurface`, Android `inverseOnSurface`. */
  onInverseSurface?: CodegenTypes.Int32 | null;
  errorContainer?: CodegenTypes.Int32 | null;
  onErrorContainer?: CodegenTypes.Int32 | null;
  screenshotDim?: CodegenTypes.Double | null;
};

/**
 * A native event's properties: the native SDKs' `PintivEventProperties`, counts and short labels
 * only (never text, a user, a screen's content or a device's data). A property the event doesn't
 * have is left out.
 */
export type NativeEventProperties = {
  count?: CodegenTypes.Int32 | null;
  anchored?: CodegenTypes.Int32 | null;
  byScroll?: CodegenTypes.Int32 | null;
  byScreen?: CodegenTypes.Int32 | null;
  offscreen?: CodegenTypes.Int32 | null;
  sent?: CodegenTypes.Int32 | null;
  imagesCount?: CodegenTypes.Int32 | null;
  waitSeconds?: CodegenTypes.Double | null;
  scope?: string | null;
  tool?: string | null;
  entry?: string | null;
  side?: string | null;
  tip?: string | null;
  reason?: string | null;
  charsBucket?: string | null;
  screenshot?: string | null;
  source?: string | null;
  via?: string | null;
  emoji?: string | null;
  from?: string | null;
  haptics?: boolean | null;
  drew?: boolean | null;
  updates?: boolean | null;
  on?: boolean | null;
  placementNamed?: boolean | null;
  sample?: CodegenTypes.Int32 | null;
  size?: CodegenTypes.Int32 | null;
  target?: string | null;
  filters?: ReadonlyArray<string> | null;
  answer?: string | null;
  /** `pinModeScrolled`: `x` (across) or `y` (up and down). */
  axis?: string | null;
};

/** One native event: `PintivEvent`'s counted name (`opened`, `pinPlaced`, …) and its properties. */
export type NativeEvent = {
  name: string;
  properties: NativeEventProperties;
};

export interface Spec extends TurboModule {
  configure(options: NativeConfigureOptions): void;
  /** `Pintiv.feedback(from:placement:)`: what it does is set in pintiv's dashboard. */
  feedback(fromTag: CodegenTypes.Int32, placement: string | null): void;
  open(): void;
  pinHere(fromTag: CodegenTypes.Int32): void;
  pointOut(fromTag: CodegenTypes.Int32): void;
  /** iOS `showsFloatingButton`, Android `isFloatingButtonEnabled`. */
  setFloatingButtonEnabled(enabled: boolean): void;
  setEnabled(enabled: boolean): void;
  /** iOS and Android `holdsPrompts`. */
  setHoldsPrompts(held: boolean): void;
  setTheme(theme: NativeTheme): void;
  /** `Pintiv.tour.anchor(view)`, held weakly; -1 clears it. */
  tourAnchor(tag: CodegenTypes.Int32): void;
  tourShow(): void;
  /** Replaces the list (at most 100 names of at most 100 characters, as JavaScript sends them). */
  excludeScreens(names: ReadonlyArray<string>): void;
  /** The screen on show (at most 100 characters), or null for none. */
  setScreen(name: string | null): void;
  /** The identity token, kept in memory only; null forgets it. */
  identify(token: string | null): void;
  /** String keys to string values (at most 20, each at most 100 characters, as JavaScript sends them). */
  setContext(context: CodegenTypes.UnsafeObject): void;
  reset(): void;
  /**
   * Whether JavaScript listens to events: the native side emits `onEvent` only while it's true
   * (false at start), so an app with no listener pays nothing for them.
   */
  setEventsEnabled(enabled: boolean): void;
  /** The native SDKs' events (`onEventWithProperties`), on the JavaScript thread. */
  readonly onEvent: CodegenTypes.EventEmitter<NativeEvent>;
}

export default TurboModuleRegistry.get<Spec>('Pintiv');
