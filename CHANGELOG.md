# Changelog

All notable changes to pintiv's React Native SDK (`@pintiv/react-native` on npm). Versions follow
[Semantic Versioning](https://semver.org); before 1.0.0, a minor version may change the public API.

## [0.2.0] - 2026-12-25

The first release for Android as well as iPhone: one install of `@pintiv/react-native` now runs pintiv's
whole feedback flow in React Native and Expo apps on both, over pintiv's iOS SDK 0.9.1 and Android SDK
0.6.1. Android 7 (API 24) or later; still iOS 15.1 or later, React Native 0.81 or later with the New
Architecture (Expo SDK 54 or later). Apps can also hold pintiv's own prompts during a purchase or a
welcome screen (`Pintiv.setHoldsPrompts`).

**Android:**

- **Added:** the Android half: the `Pintiv` Turbo Module and the `PintivMaskView` Fabric view in Kotlin, over
  pintiv's Android SDK (`com.pintiv:pintiv` from Maven Central, 0.6.1, pinned in `android/gradle.properties`; 0.6.0
  was the first release with the calls the module makes). Every call returns at once, is safe from any thread and
  never throws into JavaScript; a `from` ref resolves to its native view. Pins anchor to a view's `testID`, else
  its `nativeID` (React Native's views have no resource IDs). A `TextInput` with `secureTextEntry` is masked with
  no code, `<PintivMask>` masks what it wraps, and web views (react-native-webview) are masked whole. Requests
  name the React Native SDK (`pintiv-react-native/<version> pintiv-android/<version>`). In a development bundle
  pintiv's shake to open feedback stays off (React Native's dev menu owns the shake). A release build with R8
  needs no rule from the app.
- **Added:** the Expo config plugin now also writes the Android sign-in return URL (the intent filter for the
  Android SDK's `PintivAuthRedirectActivity`, so Google sign-in comes back to the app) and the backup exclusion of
  the Android SDK's settings file. Before, it changed nothing in `android/`.
- **Added:** events from Android reach your listener with the same names and properties as on iOS, `answer` on
  `reporterAskAnswered` and `axis` on `pinModeScrolled` included.
- **Added:** a `Modal` is a screen of its own in pin mode on Android too: it shows only its own pins, told apart by
  the outermost `testID` in its content, and `<PintivModal name>` names it.

**Holding pintiv's prompts:**

- **Added:** `Pintiv.setHoldsPrompts(held)`, the native SDKs' `holdsPrompts`, on iOS and Android: true holds what
  pintiv shows on its own ("Is this fixed for you?", the where-to-find tip, the screenshot feedback prompt, the "saved
  feedback sent" pill) around a purchase or onboarding screen, and false lets go (a held "Is this fixed for you?"
  shows a second later). False by default and never kept; set before `configure`, it holds from the start. What the
  person opens still opens. See the README's "Choose when pintiv may ask". With no code, "Is this fixed for you?"
  also waits while the app shows a modal, a sheet or an alert, or the keyboard is up.

**From pintiv's iOS SDK 0.9.1 and Android SDK 0.6.1 (both new with this release):**

- **Turning pintiv off means off:** `Pintiv.setEnabled(false)` (the native `isEnabled`) now closes feedback that is
  already open and any tip, keeps a comment being written on the device unsent, and stops every upload from that
  moment: comments and saved feedback, replies, reactions, upvotes, edits, similar-feedback text and pintiv's own
  error reports. On iPhone it starts on again at each launch, so set it before `configure` each time.
- **Comments that aren't lost:** a comment sent with an expired or refused identity token is kept on the device for
  the person who wrote it and goes once `identify` gives a new token for that same person, never with anyone else's.
  A comment refused after feedback has closed now says so in a pill over the app. `submitFailed` says why
  (`reason`).
- **Saved feedback:** on iPhone, feedback that can't go yet no longer makes the phone try again about once a
  second; a timeout or an unreachable server gets a growing wait, and saved feedback is deleted only when pintiv
  refuses it for good.
- **Screenshots:** on Android, private fields stay covered when the keyboard has pushed the screen up, and more
  kinds of fields and moving content are masked. On iPhone, a long comment put back by "Continue your comment?"
  shows at its full height, and that card no longer shows a screen's name.
- **Which builds are tester builds:** on iPhone, an App Store, ad hoc or enterprise install never counts as one. On
  Android, a release build on the staging host now counts as a store build, not a tester build, and this package
  can't mark a testing build yet: App Review and features set to testers stay off in Android release builds, also
  on staging.
- **Fixed:** an app that watches its own settings and calls `reset` or `open` from there no longer freezes on
  iPhone; a view with an opacity that isn't a number can't crash it.

**From pintiv's native SDKs (iOS SDK 0.6.x to 0.9.x, and Android SDK 0.6.0):**

- **Changed:** the iOS half now depends on pintiv's iOS SDK 0.9.x (from 0.9.1, up to the next minor version;
  0.9.0 was the first release with `holdsPrompts`), in `PintivReactNative.podspec` and `ios/Package.swift` alike (see
  its [CHANGELOG](https://github.com/pintiv-sdk/pintiv-ios/blob/main/CHANGELOG.md) for 0.7.0 to 0.9.1).
- Scrolling in pin mode: a drag scrolls the app under pin mode, which stays on, and the pins move with what they
  point at; a tap still drops a pin. `pinModeScrolled` (with `axis`, `x` or `y`) is sent once each scroll
  settles.
- Sent with Undo: a comment sent in pin mode shows "Sent" with Undo for a few seconds before it goes.
- Instant pins on iPhone: a pin just sent looks like any of the person's own pins at once, its thread opens at
  once, and it can be deleted before it lands.
- Sheets that show only their own pins: in pin mode a `Modal` shows only its own pins, never those of the screen
  under it, told apart by the outermost `testID` in its content; `<PintivModal name>` (**added**) names one whose
  content has none, given once it's on show.
- Emoji: long-press reactions and every emoji from the picker; your listener's `emoji` keeps the emoji itself (🔥,
  👏, …) as well as the five older keys (anything that isn't an emoji or a key is still dropped). 👍 is a reaction
  like any other.
- "Is this fixed for you?": `reporterAskShown`, `reporterAskAnswered` and `reporterAskDismissed` in
  `PintivEventName`, and `answer` on `reporterAskAnswered` (`fixed` or `still_happening`, typed
  `PintivReporterAskAnswer`; any other value is dropped).
- Every event property the native SDKs send reaches your listener, named as they name it: `filters`
  (`pinsFiltersApplied`), `target` (`reactionAdded`, `reactionRemoved`, `emojiPickerOpened`), `sample`
  (`sandboxSampleOpened`), `size` (`clusterExpanded`), `answer`, `axis` and `emoji`.
- **Removed:** `pinModeLeftToScroll` from `PintivEventName`: neither native SDK sends it any more (a drag in pin
  mode scrolls the app instead of leaving it).
- The native SDKs keep a few new things on the device (an unsent comment, for 24 hours, the emoji picker's last
  picks, and the keys of feedback deleted before it landed): the iOS and Android READMEs' "Privacy" sections
  list them.

**Where iOS and Android still differ:**

- On Android, `<PintivModal name>` names the screen too while the modal shows (the Android SDK keeps one name for
  both), and gives the screen its name back once the modal is rendered with `visible={false}`; on iOS the screen
  under it keeps its own name.
- When the app scrolls under pin mode while a comment is still in Sent's Undo time, on iPhone its pin follows its
  content and Undo still works; on Android the comment goes at once.
- Sign-in for updates offers Apple only on iOS; Google and an emailed code on both.
- Masking finds password, one-time-code and card fields by `textContentType` on iOS and by autofill hint on
  Android.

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
