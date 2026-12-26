/**
 * Screen names from navigation. A React Native app is one activity and one view controller, so
 * the native SDKs can't tell its screens apart: their names come only from `Pintiv.setScreen`.
 * These helpers call it on every route change, for React Navigation (its `navigationRef`) and Expo
 * Router (`useNavigationContainerRef()`, the same object). Pins, Review a build and "where people
 * get stuck" all group feedback by these names.
 *
 * A name is made of route names only (React Navigation's screen names, Expo Router's file routes
 * such as `/settings/[id]`), never a route's params, so no user data goes into it.
 */
import { rememberScreen } from './screenState';
import { useEffect, useRef } from 'react';
import { callNative, debugWarn } from './native';

/** A navigation state, as React Navigation's `getRootState()` gives it (only what's read here). */
export interface NavigationStateLike {
  index?: number;
  routes?: readonly { name?: unknown; state?: NavigationStateLike | undefined }[];
}

/** What's read of a React Navigation container ref (`createNavigationContainerRef()`, `useNavigationContainerRef()`). */
export interface NavigationRefLike {
  addListener(event: 'state', callback: () => void): (() => void) | undefined | void;
  isReady?(): boolean;
  getRootState?(): NavigationStateLike | undefined;
  getCurrentRoute?(): { name?: unknown } | undefined;
}

export interface PintivScreenTrackingOptions {
  /**
   * How a name is made: `route`, the focused screen's route name (React Navigation's default);
   * `path`, the focused route names from the root joined with `/`, without Expo Router's groups
   * (`(tabs)`) and `index` (`/`, `/settings`, `/settings/[id]`: Expo Router's routes).
   */
  naming?: 'route' | 'path';
  /** Your own name for the focused route (null for none): `route` is its name, `path` the path naming gives. */
  screenName?: (route: { name: string }, path: string) => string | null | undefined;
}

const MAX_SCREEN_NAME_LENGTH = 100;
/** How deep a state is read: navigators nest a few levels, never this many. */
const MAX_DEPTH = 32;
const HIDDEN_SEGMENTS = new Set(['index', '__root', '']);

/** The focused route names from the root, outermost first. */
export function focusedRouteNames(state: NavigationStateLike | undefined): string[] {
  const names: string[] = [];
  let current = state;
  for (let depth = 0; current !== undefined && current !== null && depth < MAX_DEPTH; depth += 1) {
    const routes = current.routes;
    if (!Array.isArray(routes) || routes.length === 0) break;
    const index = typeof current.index === 'number' && current.index >= 0 && current.index < routes.length ? current.index : routes.length - 1;
    const route = routes[index] as { name?: unknown; state?: NavigationStateLike } | undefined;
    if (route === undefined || route === null) break;
    if (typeof route.name === 'string') names.push(route.name);
    current = route.state;
  }
  return names;
}

/** Expo Router's path for the focused route names: groups, `index` and the root left out. */
export function routePath(names: readonly string[]): string {
  const segments = names
    .flatMap((name) => name.split('/'))
    .filter((segment) => !HIDDEN_SEGMENTS.has(segment) && !(segment.startsWith('(') && segment.endsWith(')')));
  return `/${segments.join('/')}`;
}

/** The screen name for the container's state now, or null for none. */
export function screenNameFor(ref: NavigationRefLike, options: PintivScreenTrackingOptions = {}): string | null {
  const ready = typeof ref.isReady === 'function' ? ref.isReady() : true;
  if (!ready) return null;
  const names = focusedRouteNames(typeof ref.getRootState === 'function' ? ref.getRootState() : undefined);
  let leaf = names[names.length - 1];
  if (leaf === undefined && typeof ref.getCurrentRoute === 'function') {
    const current = ref.getCurrentRoute();
    if (current !== undefined && current !== null && typeof current.name === 'string') leaf = current.name;
  }
  if (leaf === undefined) return null;
  const path = routePath(names.length > 0 ? names : [leaf]);
  let name: string | null | undefined = options.naming === 'path' ? path : leaf;
  if (typeof options.screenName === 'function') name = options.screenName({ name: leaf }, path);
  if (typeof name !== 'string' || name.length === 0) return null;
  return name.slice(0, MAX_SCREEN_NAME_LENGTH);
}

/**
 * Calls `Pintiv.setScreen` with the container's screen name now (once it's ready) and on every
 * route change after, only when the name changes. Returns a function that stops it. Never throws:
 * a ref that isn't a navigation container is ignored (a development bundle warns).
 */
export function trackScreens(navigationRef: NavigationRefLike, options: PintivScreenTrackingOptions = {}): () => void {
  let last: string | null | undefined;
  let stopped = false;
  const update = (): void => {
    if (stopped) return;
    let name: string | null;
    try {
      // Before the container is ready there's no route yet: the screen is left as it is.
      if (typeof navigationRef.isReady === 'function' && !navigationRef.isReady()) return;
      name = screenNameFor(navigationRef, options);
    } catch {
      debugWarn("trackScreens: couldn't read the navigation state; the screen name is kept.");
      return;
    }
    if (name === last) return;
    last = name;
    rememberScreen(name);
    callNative('setScreen', (m) => m.setScreen(name));
  };
  let unsubscribe: (() => void) | undefined;
  try {
    if (navigationRef === null || typeof navigationRef !== 'object' || typeof navigationRef.addListener !== 'function') {
      debugWarn('trackScreens needs a navigation container ref (createNavigationContainerRef or useNavigationContainerRef); ignored.');
      return () => undefined;
    }
    const result = navigationRef.addListener('state', update);
    if (typeof result === 'function') unsubscribe = result;
    update();
  } catch {
    debugWarn("trackScreens: couldn't listen to the navigation container; ignored.");
  }
  return () => {
    stopped = true;
    try {
      unsubscribe?.();
    } catch {
      // Already gone.
    }
  };
}

/**
 * A hook: `trackScreens` for as long as the component is mounted (put it in the component that
 * renders the `NavigationContainer`, or in Expo Router's root layout). The options are read once.
 */
export function usePintivScreenTracking(navigationRef: NavigationRefLike | null | undefined, options?: PintivScreenTrackingOptions): void {
  const optionsRef = useRef(options);
  useEffect(() => {
    if (navigationRef === null || navigationRef === undefined) return undefined;
    return trackScreens(navigationRef, optionsRef.current ?? {});
  }, [navigationRef]);
}

/**
 * Expo Router's helper, in the root layout (`app/_layout.tsx`):
 * `usePintivExpoRouterScreens(useNavigationContainerRef())`. Screen names are the routes' paths
 * (`/`, `/settings/[id]`), never the URL's values.
 */
export function usePintivExpoRouterScreens(navigationRef: NavigationRefLike | null | undefined): void {
  usePintivScreenTracking(navigationRef, { naming: 'path' });
}
