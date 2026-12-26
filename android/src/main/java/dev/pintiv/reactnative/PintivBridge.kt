@file:OptIn(PintivWrapperApi::class)

package dev.pintiv.reactnative

import android.app.Activity
import android.content.Context
import android.util.Log
import android.view.View
import com.facebook.react.R
import dev.pintiv.feedback.Pintiv
import dev.pintiv.feedback.PintivApiHost
import dev.pintiv.feedback.PintivEventProperties
import dev.pintiv.feedback.PintivTheme
import dev.pintiv.feedback.PintivWrapperApi
import dev.pintiv.feedback.core.pintivMasked

/**
 * Every call the React Native module makes into pintiv's Android SDK (`com.pintiv:pintiv`), and the pure conversions
 * around them. [PintivModule] (the Turbo Module) and [PintivMaskViewManager] (the Fabric view) hold no pintiv logic.
 *
 * Every entry point returns at once and never throws: the SDK's own calls only store values or schedule their work
 * (they are safe from any thread), view calls run on the main thread (the module resolves React tags there), and
 * anything that fails is dropped ([guard]; debug builds log the call's name, never a value).
 *
 * Not an API: apps never call it (it is public only so the release build's Kotlin compile reaches it from every file).
 */
object PintivBridge {
    /** The platform name this SDK reports for itself as a wrapper (the API's "Wrappers"). */
    const val WRAPPER_PLATFORM: String = "react_native"

    private const val TAG = "pintiv"

    /** At most this many filter names cross to JavaScript in one event (the SDK's filters are a handful). */
    private const val MAX_FILTERS = 16

    /** Debug builds of the app only (set by the module from the app's flags): logs carry a call's name, never a value. */
    @Volatile
    var debugLogs: Boolean = false

    /** Runs [body], dropping anything it throws (a debug build logs [name]). */
    inline fun guard(name: String, body: () -> Unit) {
        try {
            body()
        } catch (t: Throwable) {
            dropped(name, t)
        }
    }

    fun dropped(name: String, t: Throwable?) {
        if (!debugLogs) return
        try {
            Log.w(TAG, "$name failed in the native module (${t?.javaClass?.simpleName ?: "no view"}); dropped.")
        } catch (_: Throwable) {
            // Logging itself failed: nothing to do.
        }
    }

    // ---- Setup ----

    /**
     * `configure`: names the React Native SDK first (so every request the Android SDK makes from here says
     * `pintiv-react-native/<version> pintiv-android/<version>`), sets the pins' anchor names for React Native's views,
     * then stores the settings. [context] is the current activity when there is one (so pintiv knows the screen on
     * show at once: a React Native app's one activity is already resumed when JavaScript configures), else the app.
     */
    fun configure(
        context: Context,
        projectKey: String,
        apiHost: String,
        haptics: Boolean?,
        usageAnalytics: Boolean?,
        wrapperVersion: String,
        devBundle: Boolean,
    ) {
        Pintiv.identifyWrapper(WRAPPER_PLATFORM, wrapperVersion)
        Pintiv.setWrapperOwnsShake(devBundle)
        Pintiv.setAnchorIdentifierProvider(::anchorName)
        Pintiv.configure(context, projectKey, host(apiHost), haptics, usageAnalytics)
    }

    fun host(name: String?): PintivApiHost = if (name == "staging") PintivApiHost.STAGING else PintivApiHost.PRODUCTION

    /**
     * A pin's anchor for a React Native view (they have no resource IDs): its `testID`, else its `nativeID`, as React
     * Native keeps them in the view's tags. Main thread, during the SDK's anchor walk: two tag reads, nothing else.
     */
    fun anchorName(view: View): String? {
        val testId = view.getTag(R.id.react_test_id) as? String
        if (!testId.isNullOrEmpty()) return testId
        val nativeId = view.getTag(R.id.view_tag_native_id) as? String
        return nativeId?.takeIf { it.isNotEmpty() }
    }

    // ---- Opening feedback (main thread: the views are resolved there) ----

    fun feedback(from: View?, placement: String?) = Pintiv.feedback(from, placement)

    fun open() = Pintiv.open()

    fun pinHere(from: View?) = Pintiv.pinHere(from)

    fun pointOut(from: View?) = Pintiv.pointOut(from)

    fun tourAnchor(view: View?) = Pintiv.tour.anchor(view)

    fun tourShow() = Pintiv.tour.show()

    // ---- Settings ----

    fun setFloatingButtonEnabled(enabled: Boolean) {
        Pintiv.isFloatingButtonEnabled = enabled
    }

    fun setEnabled(enabled: Boolean) {
        Pintiv.isEnabled = enabled
    }

    /** `holdsPrompts`: memory only, false at each launch; it can be set before `configure`. */
    fun setHoldsPrompts(held: Boolean) {
        Pintiv.holdsPrompts = held
    }

    /** The theme's colors (32-bit ARGB, `processColor`'s) by the spec's names; a name left out keeps the default. */
    fun setTheme(colors: Map<String, Int>, screenshotDim: Double?) {
        Pintiv.setTheme(theme(colors, screenshotDim))
    }

    fun theme(colors: Map<String, Int>, screenshotDim: Double?): PintivTheme {
        val d = PintivTheme()
        val dim = screenshotDim?.takeIf { it.isFinite() }?.coerceIn(0.0, 1.0)?.toFloat()
        return PintivTheme(
            primary = colors["primary"] ?: d.primary,
            onPrimary = colors["onPrimary"] ?: d.onPrimary,
            surface = colors["surface"] ?: d.surface,
            onSurface = colors["onSurface"] ?: d.onSurface,
            onSurfaceVariant = colors["onSurfaceVariant"] ?: d.onSurfaceVariant,
            screenshotDim = dim ?: d.screenshotDim,
            scrimDim = d.scrimDim,
            primaryContainer = colors["primaryContainer"] ?: d.primaryContainer,
            onPrimaryContainer = colors["onPrimaryContainer"] ?: d.onPrimaryContainer,
            inverseSurface = colors["inverseSurface"] ?: d.inverseSurface,
            // The spec's `onInverseSurface` is Android's `inverseOnSurface`.
            inverseOnSurface = colors["onInverseSurface"] ?: d.inverseOnSurface,
            outline = colors["outline"] ?: d.outline,
            outlineVariant = colors["outlineVariant"] ?: d.outlineVariant,
            surfaceContainer = colors["surfaceContainer"] ?: d.surfaceContainer,
            errorContainer = colors["errorContainer"] ?: d.errorContainer,
            onErrorContainer = colors["onErrorContainer"] ?: d.onErrorContainer,
            pinPlacedDim = d.pinPlacedDim,
        )
    }

    fun excludeScreens(names: List<String>) = Pintiv.excludeScreens(names)

    fun setScreen(name: String?) = Pintiv.setScreen(name)

    fun identify(token: String?) = Pintiv.identify(token)

    fun setContext(context: Map<String, String>) = Pintiv.setContext(context)

    fun reset() = Pintiv.reset()

    // ---- Masking (main thread, from the Fabric view) ----

    /** True sets pintiv's mask flag on [view]; false clears it to the SDK's default (it unmasks nothing). */
    fun setMasked(view: View, masked: Boolean) = guard("PintivMaskView.masked") {
        view.pintivMasked = if (masked) true else null
    }

    // ---- Events ----

    /** The SDK's one event slot: [listener] gets every event (main thread), null stops them. */
    fun setEventListener(listener: ((String, Map<String, Any>) -> Unit)?) {
        if (listener == null) {
            Pintiv.onEventWithProperties(null)
        } else {
            Pintiv.onEventWithProperties { event, properties -> listener(event.eventName, properties(properties)) }
        }
    }

    /** The properties the event has (counts and short labels only), by the spec's names (`NativeEventProperties`). */
    fun properties(p: PintivEventProperties): Map<String, Any> {
        val out = LinkedHashMap<String, Any>()
        fun put(name: String, value: Any?) {
            if (value != null) out[name] = value
        }
        put("count", p.count)
        put("sent", p.sent)
        put("imagesCount", p.imagesCount)
        put("waitSeconds", p.waitSeconds?.toDouble())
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
        put("placementNamed", p.placementNamed)
        // The spec's newer properties: every one the SDK has, as the iOS half passes them.
        put("on", p.on)
        put("sample", p.sample)
        put("size", p.size)
        put("target", p.target)
        put("filters", p.filters?.take(MAX_FILTERS)?.toList())
        // `reporterAskAnswered` ("Is this fixed for you?"): `fixed` or `still_happening`, never the text.
        put("answer", p.answer)
        // `pinModeScrolled`: the way the app scrolled under pin mode, `x` (across) or `y` (up and down).
        put("axis", p.axis)
        return out
    }

    /** The current activity, or null when it's gone or finishing. */
    fun liveActivity(activity: Activity?): Activity? = activity?.takeIf { !it.isFinishing }
}
