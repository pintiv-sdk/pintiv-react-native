# pintiv React Native SDK

pintiv lets the people who use your app send visual feedback: they tap "Send feedback", drop a pin
on a screenshot of the app (with private views masked), draw on it if they like, and write a
comment. pintiv delivers it to your team.

`@pintiv/react-native` is a thin layer over pintiv's
[iOS SDK](https://github.com/pintiv-sdk/pintiv-ios) and
[Android SDK](https://central.sonatype.com/artifact/com.pintiv/pintiv): every screen, capture,
mask, pin, offline report and dashboard setting comes from them, and nothing of pintiv's is drawn in
JavaScript. Your app gets each new native feature when this package moves to that native version.

- **One install covers iOS and Android:** iOS 15.1 or later and Android 7 (API 24) or later. The
  same JavaScript API runs pintiv's iOS SDK on iPhone and its Android SDK on Android.
- React Native 0.81 or later, with the New Architecture (a Turbo Module and a Fabric view): Expo
  SDK 54 (React Native 0.81) and later, and bare React Native apps on 0.81 and later.
- iOS 15.1 or later and Android 7 (API 24) or later: React Native's own minimums. An Expo SDK's
  template may ask for more (Expo SDK 57 and 58 start new apps at iOS 16.4).
- Expo: a config plugin, for `npx expo prebuild` and development builds. **Expo Go isn't
  supported: use a development build.**
- Licensed under the [Apache License 2.0](LICENSE).

## Install

### Bare React Native

```sh
npm install @pintiv/react-native
cd ios && pod install
```

Then rebuild the app (`npx react-native run-ios`, `npx react-native run-android`): a native module
isn't loaded until the app is rebuilt.

- **iOS:** the pod gets pintiv's iOS SDK from its Swift package (`https://github.com/pintiv-sdk/pintiv-ios`),
  through React Native's `spm_dependency`: nothing comes from CocoaPods trunk. With React Native's
  opt-in Swift Package Manager linking (`npx react-native spm`), the package's own
  `ios/Package.swift` is used instead.
- **Android:** autolinking adds the package's Android module, and pintiv's Android SDK,
  `com.pintiv:pintiv`, comes from Maven Central, which every new React Native app already lists.
  The app's `minSdkVersion` must be 24 or later (React Native's own default).
- **Linking:** CocoaPods' default static linking works, also on React Native 0.81 (Expo SDK 54): no
  `use_frameworks!` or `USE_FRAMEWORKS` is needed for pintiv.

### Expo

```sh
npx expo install @pintiv/react-native
```

Add the plugin to `app.json` (or `app.config.js`), with the scheme of the return URL you set in
pintiv's dashboard (see "Sign-in for updates" below):

```json
{
  "expo": {
    "plugins": [["@pintiv/react-native", { "returnUrlScheme": "com.example.app" }]]
  }
}
```

Then make a development build: `npx expo run:ios`, `npx expo run:android`, or EAS Build. The plugin
runs at `npx expo prebuild` and adds only:

- the sign-in return URL: on iOS, `com.example.app` as one of the app's URL types; on Android, the
  intent filter that routes `com.example.app://pintiv-auth` to pintiv's `PintivAuthRedirectActivity`;
- the Android backup exclusion of pintiv's `shared_prefs/pintiv_sdk.xml`: in your backup rules when
  the app has them (for example another plugin's), else in pintiv's own (`res/xml/pintiv_backup_rules.xml`
  and `res/xml/pintiv_data_extraction_rules.xml`). With `android:allowBackup="false"` nothing is added.

Without `returnUrlScheme`, people sign in for updates with an emailed code only (prebuild warns).

### Expo Go

Expo Go can't load native code, so it can't run pintiv. There, every `Pintiv` call does nothing,
`<PintivMask>` renders a plain `View`, and on iOS a development bundle warns once in the console.
Nothing throws. Use a development build to try pintiv.

## Configure

Call `Pintiv.configure` once, early: at the top of your app's entry file, or in the root
component's first effect.

```tsx
import { Pintiv } from '@pintiv/react-native';

Pintiv.configure({ projectKey: 'pk_test_…' });
```

| Option | What it does |
| --- | --- |
| `projectKey` | Your project's key, from pintiv's dashboard. A new project gets a sandbox key (`pk_test_…`) at once: use it while you integrate. |
| `apiHost` | `'production'` (the default, `https://api.pintiv.com`) or `'staging'` (`https://staging.api.pintiv.com`). Each server has its own projects and keys. |
| `haptics` | pintiv's few haptic moments (a pin dropping, feedback sent). On by default. |
| `usageAnalytics` | pintiv's anonymous counts of its own feedback flow. On by default. |

`configure` stores the settings and returns at once: no capture, no request and no file in the call.
Before anyone opens feedback, the native SDKs still do a little, off the main thread, as their
READMEs' "Configure" sections say: they listen for a shake and a system screenshot (the triggers
the project can turn on in the dashboard; one may ask for the project's settings), send feedback
saved offline once the app has been active 3 seconds, check the project's settings about once a day
for "Where users may get stuck" (while `usageAnalytics` is on), check them for "Is this fixed for
you?" (only for an install that sent feedback, a person the app identified or, on iOS, someone
signed in to pintiv: on iOS once the app has been active 3 seconds, at most every 15 minutes; on Android about 5 seconds into each session), and
show the intro tour's tips and the floating button when they're on. On Android, while the app is in
the foreground, pintiv also waits on the server's signal that the dashboard's settings changed. No screenshot is taken but the
screenshot feedback prompt's small masked thumbnail, kept in memory.
To pick the server per build, read it from your own build config (for example
`apiHost: __DEV__ ? 'staging' : 'production'`, each with its own project's key).

Every `Pintiv` call can be made from anywhere, returns at once, never throws and never crashes your
app: a failure is dropped (a development bundle warns, without your values).

## Send feedback buttons

Call `Pintiv.feedback` from every "Send feedback" button in your app. What it does is set in pintiv's
dashboard (App settings › Buttons & triggers › Feedback buttons), with no app update.

```tsx
import { useRef } from 'react';
import { Pressable, Text } from 'react-native';
import { Pintiv } from '@pintiv/react-native';

export function SendFeedbackButton() {
  const ref = useRef<React.ComponentRef<typeof Pressable>>(null);
  return (
    <Pressable ref={ref} onPress={() => Pintiv.feedback({ from: ref, placement: 'settings' })}>
      <Text>Send feedback</Text>
    </Pressable>
  );
}
```

`from` is the button (a component ref): pinning spreads from it, or pintiv's pin flies from it.
`placement` names the button (1 to 40 letters, digits, `_`, `-` or `.`) so the dashboard can set
it apart; without one the button follows the default.

| Call | What it opens |
| --- | --- |
| `Pintiv.feedback({ from?, placement? })` | What the dashboard says for this button. |
| `Pintiv.open()` | `feedback()` with no button and no name. |
| `Pintiv.pinHere({ from? })` | Fixed: pin feedback on this screen straight away. |
| `Pintiv.pointOut({ from? })` | Fixed: "Go to the screen" straight away, with no sheet. |

```tsx
Pintiv.setFloatingButtonEnabled(true);          // pintiv's draggable button on every screen; off by default
Pintiv.setEnabled(false);                       // turns pintiv off: feedback does nothing, nothing saved is sent
Pintiv.setHoldsPrompts(true);                   // pintiv shows nothing on its own (see "Choose when pintiv may ask")
Pintiv.setTheme({ primary: '#006A60' });        // pintiv's colors, from the next open
Pintiv.tour.anchor(sendFeedbackButtonRef);      // the intro tour's first tip points at your button
Pintiv.tour.show();                             // shows the pinning tips again
```

`setTheme` takes `primary`, `onPrimary`, `primaryContainer`, `onPrimaryContainer`, `surface`,
`onSurface`, `onSurfaceVariant`, `surfaceContainer`, `outline`, `outlineVariant`, `inverseSurface`,
`onInverseSurface`, `errorContainer` and `onErrorContainer` (a color string such as `'#006A60'` or
`'rgb(0, 106, 96)'`, or a number; `PlatformColor` and `DynamicColorIOS` aren't taken) and
`screenshotDim` (0 to 1); each one left out, or not a color, keeps pintiv's default.

The project's Feedback experience features (drawing, pins, similar feedback, My feedback, the screenshot feedback prompt,
shake to open feedback) are set in pintiv's dashboard (App settings › Feedback tools, and Buttons &
triggers), as for native apps: see the
[iOS](https://github.com/pintiv-sdk/pintiv-ios#feedback-experience) and
[Android](https://github.com/pintiv-sdk/pintiv-android#feedback-experience) READMEs.

### Choose when pintiv may ask

pintiv shows a few things nobody opened: "Is this fixed for you?" (after a fix ships, to the person
who reported the problem), the tip pointing at your feedback button, the screenshot feedback prompt
and the "saved feedback sent" pill. Some screens shouldn't be interrupted, such as a purchase or
onboarding screen. Hold them there, on iOS and Android alike (here with React Navigation's
`useFocusEffect`; any screen's mount and unmount work too):

```tsx
useFocusEffect(
  useCallback(() => {
    Pintiv.setHoldsPrompts(true);               // the purchase screen is on show: pintiv shows nothing on its own
    return () => Pintiv.setHoldsPrompts(false); // it's gone: a held "Is this fixed for you?" shows a second later
  }, []),
);
```

It's false by default and never kept: each launch starts at false. Set before `configure`, it holds
from the start. While it's true, what the person opens still opens, the floating button stays,
feedback and counts still go, and nothing is deleted; a card already open stays open. Only `true` or
`false` is taken (anything else is ignored). pintiv also waits by itself, with no code, while the app
shows a modal, a sheet or an alert, or the keyboard is up; `setHoldsPrompts` is the sure way to hold
a paywall. It sets the native SDKs' `holdsPrompts`.

### Shake to open feedback in debug builds

React Native's dev menu opens when you shake a debug build (on the iOS Simulator, ⌃⌘Z; on the
Android emulator, ⌘M or Ctrl+M). So that one shake doesn't open both:

- **Debug builds** (a development bundle, `__DEV__`): pintiv's shake to open feedback is off, whatever
  the project's Shake setting says. A shake opens React Native's dev menu, as it always has. Open
  pintiv from your own button, the floating button, or `Pintiv.open()`.
- **Release builds**: shake to open feedback follows the project's Shake setting (off for new projects),
  as in a native app. React Native has no dev menu there.

## Masking

pintiv paints a solid box over private content in every screenshot, in memory, before the image is
shown, kept or sent. With no code:

- a `TextInput` with `secureTextEntry` (and on iOS, one whose `textContentType` is a password,
  one-time code or card field; on Android, one with a password, one-time code or card autofill hint);
- every web view (`react-native-webview`), whole.

Mark anything else private with `<PintivMask>`:

```tsx
import { PintivMask } from '@pintiv/react-native';

<PintivMask style={styles.card}>
  <Text>{account.number}</Text>
</PintivMask>
```

`<PintivMask>` is a native view (it takes every `View` prop): it and everything inside it is masked
in every capture. `masked={false}` adds no mask (for a mask that is conditional); it unmasks
nothing. A web view can't be opted out of its mask from React Native yet (the native SDKs'
`pintivMasked = false` on a web view): it stays masked whole. What is masked can also be set per app in pintiv's dashboard (App settings › Privacy › Screenshot
privacy): see the iOS and Android READMEs' "Masking" sections for the levels.

## Screen names

A React Native app is one activity and one view controller, so pintiv can't tell its screens apart
by itself: name them. Pins, App Review and "where users may get stuck" all need these names, and
`excludeScreens` matches them.

**React Navigation:** pass the container's ref, and every route change sets the screen's name (its
route name):

```tsx
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { usePintivScreenTracking } from '@pintiv/react-native';

const navigationRef = createNavigationContainerRef();

export default function App() {
  usePintivScreenTracking(navigationRef);
  return <NavigationContainer ref={navigationRef}>{/* … */}</NavigationContainer>;
}
```

**Expo Router:** in the root layout (`app/_layout.tsx`); screen names are the routes' paths
(`/`, `/settings`, `/settings/[id]`), without groups:

```tsx
import { Stack, useNavigationContainerRef } from 'expo-router';
import { usePintivExpoRouterScreens } from '@pintiv/react-native';

export default function RootLayout() {
  usePintivExpoRouterScreens(useNavigationContainerRef());
  return <Stack />;
}
```

Names are made of route names only, never a route's params, so no user data goes into them. To
name screens your own way, pass `screenName: (route, path) => string | null` to
`usePintivScreenTracking` (or to `Pintiv.trackScreens(navigationRef, options)`, outside React), or
call `Pintiv.setScreen(name)` yourself.

```tsx
Pintiv.excludeScreens(['Checkout', '/settings/payment']); // never a screenshot there: feedback is text-only
Pintiv.setScreen('Checkout');                             // the screen on show, null for none
```

`excludeScreens` replaces the previous list, and keeps at most 100 names of at most 100 characters.

### Modals

On iOS and Android a `Modal` is a screen of its own in pin mode: it shows only its own pins, never those of the
screen under it, and its "above" and "below" markers count only pins on the modal. An unnamed `Modal`
is told apart by the outermost `testID` in its content, so two modals whose content has different
`testID`s keep their own pins with no name.

**Name your sheets so each keeps its own pins** (optional): only two modals with the same content (or
with no `testID` in it) need a name. `<PintivModal>` is React Native's `Modal` with a `name`, given once
the modal is on show; every other prop is `Modal`'s:

```tsx
import { PintivModal } from '@pintiv/react-native';

<PintivModal name="Reviews" visible={open} animationType="slide" onRequestClose={close}>
  <ReviewsSheet />
</PintivModal>
```

On iOS the screen under it keeps its name, and gets it back once the modal closes. On Android the
name is the screen's too while the modal shows (the Android SDK keeps one name for both), and
`<PintivModal>` gives the screen back the name it had (the last `Pintiv.setScreen`, or React
Navigation's) once it's rendered with `visible={false}`; a modal unmounted while on show doesn't, so
keep it mounted and close it with `visible`.

## Pins that stick: give the views people comment on a `testID`

When someone drops a pin, pintiv records what it points at, so the pin finds its view again when pin
mode opens later: after a scroll, a re-render, or on another device. React Native's views have no
stable IDs of their own, and React Native's renderer removes views that only lay others out, so
give the views people are likely to comment on (cards, rows, sections, buttons) a `testID`:

```tsx
<View testID="order-total" style={styles.card}>
  <Text>Total</Text>
  <Text>{total}</Text>
</View>

{items.map((item) => (
  <View key={item.id} testID={`cart-row-${item.id}`} style={styles.row}>…</View>
))}
```

- pintiv uses a view's `testID` (on iOS, its accessibility identifier) as the pin's anchor, or its
  `nativeID` when it has no `testID`. Use IDs that stay the same across launches, and never put
  personal data in them (a name or an email): they are sent with the feedback.
- A view with neither is found by its place in the screen's view tree and, in a `ScrollView` or a
  list, by the scroll offset. That holds through scrolling, but a re-render that adds or removes
  views before it can move such a pin.
- Many views may share one `testID` (every row "cart-row"): give each row its own, as above, or the
  pin is placed where it was dropped on the screenshot.

## Identify the user, and reset

If your app has its own signed-in users, identify them with a token your backend makes (an HS256
JWT signed with one of the project's identity secrets, living an hour at most; see the native
READMEs' "Identify the user" for its claims):

```tsx
Pintiv.identify(token);          // kept in memory only; null forgets it
Pintiv.setContext({ plan: 'pro' }); // at most 20 pairs, keys and values at most 100 characters; no personal data
Pintiv.reset();                  // when the user signs out of your app
```

**Getting the identity secret.** In pintiv, open App settings › Privacy › User identification
and choose Generate identity secret (owners and admins). pintiv makes the secret (`pis_…`) and shows it
once: copy it to your server (for example as `PINTIV_IDENTITY_SECRET`), never into the app.
A token signed with it must carry `aud` set to your App ID, shown beside the secret (with
`jsonwebtoken` in Node: `jwt.sign({ sub: user.id, name: user.name, email: user.email },
process.env.PINTIV_IDENTITY_SECRET, { algorithm: "HS256", expiresIn: "1h", audience: "<App ID>" })`,
which sets `iat` and `exp` itself); without it the token is refused. To rotate, choose
Generate a new secret: tokens signed with either secret work until you remove the old one, so switch
your server to the new one first, then choose Remove old secret.

`reset()` separates the next person from this one: a new installation ID, the token, the context
and pintiv's own sign-in cleared, an open feedback flow closed, the intro tour started over.
Reports saved offline still send as their sender.

**Contact email: deprecated.** A submission's `contactEmail` field (an email typed in the app) is
deprecated: this SDK has no call that sets it, and pintiv's server accepts the
field and ignores it: it isn't stored, and your team never sees it. To let your team reply, use an
identity token with an `email` claim, or pintiv's sign-in for updates.

## Sign-in for updates

People can sign in to get updates on their feedback. An emailed code needs nothing from your app.
Google (and Apple, on iOS) open a browser that comes back to your app through the project's return
URL, set in pintiv's dashboard, for example `com.example.app://pintiv-auth`: give its scheme
(`com.example.app`) to the Expo plugin as `returnUrlScheme`. Use a scheme of its own, not the
Expo `scheme` your app already opens links with.

In a bare React Native app, add the URL type to `ios/<App>/Info.plist` and the intent filter to
`android/app/src/main/AndroidManifest.xml` yourself, as the
[iOS](https://github.com/pintiv-sdk/pintiv-ios#sign-in-for-feedback-updates-the-callback-url-type) and
[Android](https://github.com/pintiv-sdk/pintiv-android#sign-in-for-updates) READMEs show, and the
[backup exclusion](https://github.com/pintiv-sdk/pintiv-android#keep-pintivs-file-out-of-backups).

## Events

One listener API for pintiv's events, with the native SDKs' names and properties: counts and short
labels only, never text, a user, a screen's content or a device's data.

```tsx
import { useEffect } from 'react';
import { Pintiv } from '@pintiv/react-native';

useEffect(() => {
  const subscription = Pintiv.addEventListener((event) => {
    if (event.name === 'submitted') myAnalytics.track('feedback_sent');
    if (event.name === 'opened') myAnalytics.track('feedback_opened', { entry: event.properties.entry });
  });
  return () => subscription.remove();
}, []);
```

`event.name` is the native event's name (`opened`, `pinPlaced`, `submitted`, `commentSent`,
`tourTipShown`, …; the full list is `PintivEventName`), and `event.properties` its
`PintivEventProperties` (`entry`, `count`, `charsBucket`, `imagesCount`, `tool`, `tip`, …), a
property the event doesn't have left out. New events may come with a native release, so give a
`switch` a `default` branch. Events come only while a listener is added.

## Privacy

pintiv's privacy is the native SDKs': what is sent, what is never sent, what pintiv counts, what
the SDK keeps on the device, and the store forms (Apple's privacy manifest, Google Play's Data
safety). Read them in the iOS README's
[Privacy](https://github.com/pintiv-sdk/pintiv-ios#privacy) and the Android README's
[Privacy](https://github.com/pintiv-sdk/pintiv-android#privacy). This package adds no request, no
file and no tracking of its own: it passes your calls to the native SDKs, and tells pintiv's server
that the app uses the React Native SDK, and which version, beside the native SDK's own (in the user
agent and the settings requests' headers; nothing about the person or the device is added).

- While someone is identified (`Pintiv.identify(token)`), their identity token, which holds your
  user's ID (`sub`) and any name or email you put in it, goes with every request for the project's
  settings, the daily check and "Is this fixed for you?"'s included, not only with their feedback,
  pins and replies; and so does pintiv's sign-in session when the person signed in. Never with the
  "Where users may get stuck" counts.
- The token and the context are kept in memory only. What the SDKs keep on the device (the install
  ID, feedback saved offline, an unsent comment for 24 hours, the emoji picker's last picks, …) is in
  their "What the SDK keeps on the device" sections.

## Testing your app with Jest

The package ships ES modules. In your app's Jest config, let Jest transform it
(`transformIgnorePatterns: ['node_modules/(?!(@react-native|react-native|@pintiv/react-native)/)']`),
or mock it (`jest.mock('@pintiv/react-native')`). Without the native module (as in Jest) every call
does nothing.

## Versions

Releases follow [Semantic Versioning](https://semver.org). Before 1.0.0 a minor release may change
the public API; patch releases never do. Each release's changes, and the native SDK versions it
wraps, are in [CHANGELOG.md](CHANGELOG.md).

## Support

support@pintiv.com, or an issue on https://github.com/pintiv-sdk/pintiv-react-native/issues.

## License

Apache License 2.0: see [LICENSE](LICENSE) and [NOTICE](NOTICE).
