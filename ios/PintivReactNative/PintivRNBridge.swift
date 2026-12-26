// The Swift half of the iOS module: every call into pintiv's iOS SDK. PintivModule.mm (the Turbo
// Module) and PintivMaskViewComponentView.mm (the Fabric view) call it; they hold no pintiv logic.
//
// Every entry point here returns at once, never throws and never blocks: the iOS SDK's own calls
// are safe from any thread and only store values or schedule their work, and anything that touches
// a view runs on the main thread (the module resolves React tags there before calling in).
import Foundation
import UIKit
@_spi(PintivWrapper) import FeedbackUI
#if DEBUG
@_spi(PintivDebug) import FeedbackUI
#endif

@objc(PintivRNBridge)
public final class PintivRNBridge: NSObject {
    /// The platform name this SDK reports for itself as a wrapper: the iOS SDK sends it in the
    /// `X-Pintiv-Platform` header of the config request and the events batches.
    static let wrapperPlatform = "react_native"

    // MARK: Setup

    /// `configure`: names the React Native SDK first (so every request the iOS SDK makes from here
    /// says `pintiv-react-native/<version> pintiv-ios/<version>`), then stores the settings.
    /// `haptics` and `usageAnalytics` nil keep what an earlier configure said.
    @objc public static func configure(projectKey: String, apiHost: String, haptics: NSNumber?, usageAnalytics: NSNumber?,
                                       wrapperVersion: String, devBundle: Bool) {
        Pintiv.identifyWrapper(platform: wrapperPlatform, version: wrapperVersion, ownsShake: devBundle)
        #if DEBUG
        // pintiv's own sample app and its UI test only (debug builds): `-pintivStub "<script>"`
        // answers the SDK's requests in process, as the native samples do; nothing leaves the device.
        if let script = UserDefaults.standard.string(forKey: "pintivStub") {
            Pintiv.useStubNetwork(script)
        }
        #endif
        Pintiv.configure(projectKey: projectKey, apiHost: apiHost == "staging" ? .staging : .production,
                         haptics: haptics?.boolValue, usageAnalytics: usageAnalytics?.boolValue)
    }

    /// A pin's anchor for a React Native view with no `testID` (its `accessibilityIdentifier`): its
    /// `nativeID`, from the module (which knows React Native's view classes). Main thread.
    @objc public static func setAnchorIdentifierProvider(_ provider: @escaping (UIView) -> String?) {
        Pintiv.setAnchorIdentifierProvider { view in provider(view) }
    }

    /// React Native's own views over the app that are never a pin's target: its debugging overlay
    /// (development builds draw it over the whole screen, taking no touches). A pin dropped there
    /// anchors to the app's view under it. Main thread.
    @objc public static func setAnchorIgnoredViews(_ isIgnored: @escaping (UIView) -> Bool) {
        Pintiv.setAnchorIgnoredViews { view in isIgnored(view) }
    }

    // MARK: Opening feedback (main thread: the views are resolved there)

    @objc public static func feedback(from view: UIView?, placement: String?) {
        Pintiv.feedback(from: view, placement: placement)
    }

    @objc public static func open() {
        Pintiv.open()
    }

    @objc public static func pinHere(from view: UIView?) {
        Pintiv.pinHere(from: view)
    }

    @objc public static func pointOut(from view: UIView?) {
        Pintiv.pointOut(from: view)
    }

    @objc public static func tourAnchor(_ view: UIView?) {
        Pintiv.tour.anchor(view)
    }

    @objc public static func tourShow() {
        Pintiv.tour.resetPinModeTips()
    }

    // MARK: Settings

    @objc public static func setFloatingButtonEnabled(_ enabled: Bool) {
        Pintiv.showsFloatingButton = enabled
    }

    @objc public static func setEnabled(_ enabled: Bool) {
        Pintiv.isEnabled = enabled
    }

    /// `holdsPrompts`: memory only, false at each launch; it can be set before `configure`.
    @objc public static func setHoldsPrompts(_ held: Bool) {
        Pintiv.holdsPrompts = held
    }

    /// The theme's colors as 32-bit ARGB (`processColor`'s), by name; a name left out keeps the
    /// default. `screenshotDim` from 0 to 1.
    @objc public static func setTheme(colors: [String: NSNumber], screenshotDim: NSNumber?) {
        Pintiv.theme = theme(colors: colors, screenshotDim: screenshotDim?.doubleValue)
    }

    static func theme(colors: [String: NSNumber], screenshotDim: Double?) -> PintivTheme {
        var theme = PintivTheme.default
        func color(_ name: String) -> UIColor? { colors[name].map { uiColor(argb: $0.int64Value) } }
        if let value = color("primary") { theme.primary = value }
        if let value = color("onPrimary") { theme.onPrimary = value }
        if let value = color("primaryContainer") { theme.primaryContainer = value }
        if let value = color("onPrimaryContainer") { theme.onPrimaryContainer = value }
        if let value = color("surface") { theme.surface = value }
        if let value = color("onSurface") { theme.onSurface = value }
        if let value = color("onSurfaceVariant") { theme.onSurfaceVariant = value }
        if let value = color("surfaceContainer") { theme.surfaceContainer = value }
        if let value = color("outline") { theme.outline = value }
        if let value = color("outlineVariant") { theme.outlineVariant = value }
        if let value = color("inverseSurface") { theme.inverseSurface = value }
        if let value = color("onInverseSurface") { theme.onInverseSurface = value }
        if let value = color("errorContainer") { theme.errorContainer = value }
        if let value = color("onErrorContainer") { theme.onErrorContainer = value }
        if let dim = screenshotDim, dim.isFinite { theme.screenshotDim = CGFloat(min(1, max(0, dim))) }
        return theme
    }

    /// `0xAARRGGBB` (as a signed or unsigned 32-bit value) as a color.
    static func uiColor(argb value: Int64) -> UIColor {
        let bits = UInt32(truncatingIfNeeded: value)
        return UIColor(red: CGFloat((bits >> 16) & 0xFF) / 255, green: CGFloat((bits >> 8) & 0xFF) / 255,
                       blue: CGFloat(bits & 0xFF) / 255, alpha: CGFloat((bits >> 24) & 0xFF) / 255)
    }

    @objc public static func excludeScreens(_ names: [String]) {
        Pintiv.excludedScreens = names
    }

    @objc public static func setScreen(_ name: String?) {
        Pintiv.setNavigationScreen(name)
    }

    @objc public static func identify(_ token: String?) {
        Pintiv.identify(token: token)
    }

    @objc public static func setContext(_ context: [String: String]) {
        Pintiv.context = context
    }

    @objc public static func reset() {
        Pintiv.reset()
    }

    // MARK: Masking (main thread, from the Fabric view)

    @objc public static func setMasked(_ view: UIView, masked: Bool) {
        view.pintivMasked = masked
    }

    // MARK: Events

    /// The module whose handler the iOS SDK holds (its one event slot), so an old module (a reload,
    /// or a second React Native host) never clears a newer one's. Guarded by `ownerLock`.
    private static let ownerLock = NSLock()
    private static weak var eventOwner: AnyObject?

    /// Sends each native event to `emit` (name and properties, as the spec's `NativeEvent`) for
    /// `owner`, which takes the slot over from any earlier owner. The handler runs on the main thread;
    /// `emit` hands the event to JavaScript.
    @objc public static func setEventHandler(_ emit: @escaping ([String: Any]) -> Void, owner: AnyObject) {
        ownerLock.lock()
        eventOwner = owner
        Pintiv.onEventWithProperties { event, properties in
            emit(["name": event.rawValue, "properties": dictionary(properties)])
        }
        ownerLock.unlock()
    }

    /// Stops the events, only when `owner` still holds the slot.
    @objc public static func clearEventHandler(owner: AnyObject) {
        ownerLock.lock()
        defer { ownerLock.unlock() }
        guard eventOwner === owner || eventOwner == nil else { return }
        eventOwner = nil
        Pintiv.onEventWithProperties(nil)
    }

    /// Whether `owner` holds the event slot (tests and the module's own check).
    @objc public static func ownsEvents(_ owner: AnyObject) -> Bool {
        ownerLock.lock()
        defer { ownerLock.unlock() }
        return eventOwner === owner
    }

    /// The most filter labels passed on in one event (the SDK names five).
    static let maxFilters = 20

    /// The properties the event has (counts and short labels only), by the spec's names.
    static func dictionary(_ p: PintivEventProperties) -> [String: Any] {
        var out: [String: Any] = [:]
        func put(_ name: String, _ value: Any?) { if let value { out[name] = value } }
        put("count", p.count)
        put("anchored", p.anchored)
        put("byScroll", p.byScroll)
        put("byScreen", p.byScreen)
        put("offscreen", p.offscreen)
        put("sent", p.sent)
        put("imagesCount", p.imagesCount)
        put("waitSeconds", p.waitSeconds)
        put("scope", p.scope)
        put("tool", p.tool)
        put("entry", p.entry)
        put("side", p.side)
        put("tip", p.tip)
        put("reason", p.reason)
        put("charsBucket", p.charsBucket)
        put("screenshot", p.screenshot)
        put("source", p.source)
        put("via", p.via)
        put("emoji", p.emoji)
        put("from", p.from)
        put("haptics", p.haptics)
        put("drew", p.drew)
        put("updates", p.updates)
        put("on", p.on)
        put("placementNamed", p.placementNamed)
        put("sample", p.sample)
        put("size", p.size)
        put("target", p.target)
        put("filters", p.filters.map { Array($0.prefix(maxFilters)) })
        put("answer", reflected("answer", of: p))
        put("axis", reflected("axis", of: p))
        return out
    }

    /// A label property read by name: `answer` (`reporterAskAnswered`, "Is this fixed for you?") and `axis`
    /// came after 0.7.0, which this half once built against; 0.9.1, its minimum now, has both, so this is a
    /// leftover that still works. Nil when the SDK doesn't have it or the event doesn't set it.
    static func reflected(_ name: String, of subject: Any) -> String? {
        for child in Mirror(reflecting: subject).children where child.label == name {
            return child.value as? String
        }
        return nil
    }
}
