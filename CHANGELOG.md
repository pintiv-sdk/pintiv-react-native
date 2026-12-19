# Changelog

All notable changes to pintiv's React Native SDK (`@pintiv/react-native` on npm). Versions follow
[Semantic Versioning](https://semver.org); before 1.0.0, a minor version may change the public API.

## [0.1.0] - 2026-12-18

The first release: pintiv for React Native and Expo apps on iOS, over pintiv's iOS SDK 0.6.x (from
0.6.0, the first release with the wrapper SPI, from its Swift package).

Platforms: iOS only. Android comes in the next version. Until then, on Android the package installs
and the app builds: autolinking leaves the package out (it has no Android module yet), every call
does nothing and logs nothing (no throw, no warning), `<PintivMask>` renders a plain `View` with its
children, and the Expo config plugin changes nothing in `android/`.

- `Pintiv.configure({ projectKey, apiHost, haptics, usageAnalytics })`.
- Send feedback buttons: `Pintiv.feedback({ from, placement })`, `open()`, `pinHere({ from })` and
  `pointOut({ from })`, with `from` a component ref.
- `setFloatingButtonEnabled`, `setEnabled`, `setTheme`, `tour.anchor(ref)` and `tour.show()`.
- Screens: `excludeScreens`, `setScreen`, and `usePintivScreenTracking(navigationRef)` (React
  Navigation) and `usePintivExpoRouterScreens(useNavigationContainerRef())` (Expo Router), which
  name the screen on every route change.
- `identify`, `setContext` and `reset`.
- Events: `Pintiv.addEventListener`, with the native SDK's event names and properties (counts and
  short labels only).
- Masking: `<PintivMask>`, a native view that masks what it wraps; a `TextInput` with
  `secureTextEntry` is masked with no code.
- Pins stick to a view's `testID` (or `nativeID`): see "Pins that stick" in the README.
- Requests name the React Native SDK (`pintiv-react-native/<version> pintiv-ios/<version>`).
- The Expo config plugin: the sign-in return URL's iOS URL type (`returnUrlScheme`).
- New Architecture only (a Turbo Module and a Fabric view): React Native 0.81 and later (Expo SDK
  54 and later); `react-native` 0.81 and `react` 19.1 satisfy the peer dependencies. iOS 15.1 or
  later. Node 20.19.4 or later to install. In Expo Go every call does nothing.
