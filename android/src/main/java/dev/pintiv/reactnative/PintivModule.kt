package dev.pintiv.reactnative

import android.content.pm.ApplicationInfo
import android.os.Handler
import android.os.Looper
import android.view.View
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.UIManagerHelper
import java.lang.ref.WeakReference

/**
 * The `Pintiv` Turbo Module (src/specs/NativePintiv.ts): React Native's side of the contract, over [PintivBridge],
 * which makes every call into pintiv's Android SDK.
 *
 * - Creating it costs nothing and can't fail: no SDK call, no View work, no file, no main-thread setup. The SDK is
 *   first touched in `configure`, which only stores settings.
 * - Every method returns at once and never throws into JavaScript: each body runs inside [PintivBridge.guard], and a
 *   failure is dropped (debug builds log the method's name, never a value).
 * - Views come as React tags (-1 for none) and are resolved on the main thread (at once when called there, else on
 *   its next turn), where the SDK's view calls run; a tag with no view (unmounted, or flattened away by Fabric) is
 *   none.
 */
@ReactModule(name = PintivModule.NAME)
class PintivModule(private val context: ReactApplicationContext) : NativePintivSpec(context), LifecycleEventListener {
    private val main by lazy { Handler(Looper.getMainLooper()) }

    /** Whether JavaScript listens (`setEventsEnabled`). Guarded by `this`. */
    private var eventsEnabled = false

    /**
     * The screen JavaScript named last (`setScreen`), given to the SDK again whenever the app's activity resumes: the
     * Android SDK drops a screen name when another activity resumes (the sign-in browser's return, a permission
     * dialog's activity), and a React Native app has one activity, whose name says nothing. Guarded by `this`.
     */
    private var screen: String? = null

    /**
     * The last `configure`, to give again with the activity when it was made without one. JavaScript's `configure`
     * runs on its own thread while the app starts: its activity may already be resumed (the Android SDK, configured
     * after that, never saw the resume) while React Native doesn't name it as the current activity yet. The SDK then
     * knows no resumed activity, and every open is ignored ("no resumed activity") until the app comes back to the
     * foreground. So the first `onHostResume` (React Native calls it at once when the host is already resumed) gives
     * the same settings again with the activity. Guarded by `this`.
     */
    private var configuredWithoutActivity: (() -> Boolean)? = null

    /**
     * Held while a configure gives its settings and keeps (or drops) the closure above, and while onHostResume takes and
     * runs it: a newer configure (another key) never has an older one's settings given after it.
     */
    private val configureLock = Any()

    /** Whether the lifecycle listener is added (once, in `configure`). Guarded by `this`. */
    private var listening = false

    /**
     * Set by [invalidate] (a reload, or the React host going away): a call JavaScript queued before it does nothing
     * after it, so a dropped module never takes the SDK's event slot or a lifecycle listener again. Guarded by `this`.
     */
    private var invalidated = false

    private fun isInvalidated(): Boolean = synchronized(this) { invalidated }

    override fun getName(): String = NAME

    // ---- Setup ----

    override fun configure(options: ReadableMap) = guard("configure") {
        if (isInvalidated()) return@guard
        val key = options.string("projectKey") ?: return@guard
        val host = options.string("apiHost") ?: "production"
        val version = options.string("wrapperVersion") ?: ""
        val haptics = options.optionalBoolean("haptics")
        val usage = options.optionalBoolean("usageAnalytics")
        val devBundle = options.optionalBoolean("devBundle") ?: false
        PintivBridge.debugLogs = isDebuggableApp()
        synchronized(configureLock) {
            val activity = PintivBridge.liveActivity(context.currentActivity)
            PintivBridge.configure(activity ?: context.applicationContext ?: context, key, host, haptics, usage, version, devBundle)
            // Returns whether it could give them (false: still no activity, so it's kept for the next resume).
            val again: (() -> Boolean)? = if (activity != null) null else {
                {
                    val now = PintivBridge.liveActivity(context.currentActivity)
                    if (now != null) PintivBridge.configure(now, key, host, haptics, usage, version, devBundle)
                    now != null
                }
            }
            synchronized(this) { configuredWithoutActivity = again }
        }
        val add = synchronized(this) { !invalidated && !listening.also { listening = true } }
        if (add) context.addLifecycleEventListener(this)
    }

    private fun isDebuggableApp(): Boolean = try {
        (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
    } catch (_: Throwable) {
        false
    }

    // ---- Opening feedback ----

    override fun feedback(fromTag: Double, placement: String?) {
        val name = placement
        onMain("feedback") { PintivBridge.feedback(viewForTag(fromTag), name) }
    }

    override fun open() = guard("open") { PintivBridge.open() }

    override fun pinHere(fromTag: Double) = onMain("pinHere") { PintivBridge.pinHere(viewForTag(fromTag)) }

    override fun pointOut(fromTag: Double) = onMain("pointOut") { PintivBridge.pointOut(viewForTag(fromTag)) }

    override fun tourAnchor(tag: Double) = onMain("tour.anchor") { PintivBridge.tourAnchor(viewForTag(tag)) }

    override fun tourShow() = guard("tour.show") { PintivBridge.tourShow() }

    // ---- Settings ----

    override fun setFloatingButtonEnabled(enabled: Boolean) = guard("setFloatingButtonEnabled") {
        PintivBridge.setFloatingButtonEnabled(enabled)
    }

    override fun setEnabled(enabled: Boolean) = guard("setEnabled") { PintivBridge.setEnabled(enabled) }

    override fun setHoldsPrompts(held: Boolean) = guard("setHoldsPrompts") { PintivBridge.setHoldsPrompts(held) }

    override fun setTheme(theme: ReadableMap) = guard("setTheme") {
        val colors = HashMap<String, Int>()
        for (name in THEME_COLORS) {
            val value = theme.number(name) ?: continue
            // A 32-bit ARGB color, signed or unsigned: its low 32 bits.
            if (value.isFinite()) colors[name] = value.toLong().toInt()
        }
        PintivBridge.setTheme(colors, theme.number("screenshotDim"))
    }

    override fun excludeScreens(names: ReadableArray) = guard("excludeScreens") {
        val kept = ArrayList<String>()
        for (i in 0 until minOf(names.size(), MAX_EXCLUDED_SCREENS)) {
            if (names.getType(i) == ReadableType.String) names.getString(i)?.let { kept.add(it) }
        }
        PintivBridge.excludeScreens(kept)
    }

    override fun setScreen(name: String?) = guard("setScreen") {
        synchronized(this) { screen = name }
        PintivBridge.setScreen(name)
    }

    override fun identify(token: String?) = guard("identify") { PintivBridge.identify(token) }

    override fun setContext(context: ReadableMap) = guard("setContext") {
        val pairs = LinkedHashMap<String, String>()
        val keys = context.keySetIterator()
        while (keys.hasNextKey() && pairs.size < MAX_CONTEXT_PAIRS) {
            val key = keys.nextKey()
            if (context.getType(key) == ReadableType.String) context.getString(key)?.let { pairs[key] = it }
        }
        PintivBridge.setContext(pairs)
    }

    override fun reset() = guard("reset") { PintivBridge.reset() }

    // ---- Events ----

    override fun setEventsEnabled(enabled: Boolean) = guard("setEventsEnabled") {
        synchronized(this) {
            if (invalidated) return@guard
            // Already on and still this module's (a reload or a second React Native host may have taken the SDK's
            // one event slot since: then it's set again).
            if (eventsEnabled == enabled && (!enabled || owner?.get() === this)) return@guard
            eventsEnabled = enabled
        }
        if (!enabled) {
            synchronized(OWNER_LOCK) {
                val current = owner?.get()
                if (current === this || current == null) {
                    owner = null
                    PintivBridge.setEventListener(null)
                }
            }
            return@guard
        }
        synchronized(OWNER_LOCK) {
            // invalidate() may have run since the check above: a dropped module never takes the slot.
            if (isInvalidated()) return@guard
            val module = WeakReference(this)
            owner = module
            // The SDK holds the listener statically: it reaches this module only weakly.
            PintivBridge.setEventListener { name, properties -> module.get()?.emit(name, properties) }
        }
    }

    private fun emit(name: String, properties: Map<String, Any>) = guard("onEvent") {
        if (!synchronized(this) { eventsEnabled && !invalidated }) return@guard
        val event = Arguments.createMap()
        event.putString("name", name)
        event.putMap("properties", writable(properties))
        emitOnEvent(event)
    }

    private fun writable(properties: Map<String, Any>): WritableMap {
        val map = Arguments.createMap()
        for ((k, v) in properties) {
            when (v) {
                is Int -> map.putInt(k, v)
                is Double -> map.putDouble(k, v)
                is Boolean -> map.putBoolean(k, v)
                is String -> map.putString(k, v)
                is List<*> -> map.putArray(k, Arguments.createArray().apply { v.forEach { if (it is String) pushString(it) } })
            }
        }
        return map
    }

    // ---- The app's activity ----

    override fun onHostResume() = guard("onHostResume") {
        // A configure made before React Native named the activity: the same settings again, now with it.
        synchronized(configureLock) {
            val again = synchronized(this) { if (invalidated) null else configuredWithoutActivity }
            if (again != null && again()) synchronized(this) { if (configuredWithoutActivity === again) configuredWithoutActivity = null }
        }
        // The activity is resumed again: the screen JavaScript named is its screen again (see [screen]).
        val name = synchronized(this) { screen } ?: return@guard
        PintivBridge.setScreen(name)
    }

    override fun onHostPause() = Unit

    override fun onHostDestroy() = Unit

    override fun invalidate() {
        guard("invalidate") {
            synchronized(this) {
                invalidated = true
                eventsEnabled = false
                configuredWithoutActivity = null
            }
            context.removeLifecycleEventListener(this)
            synchronized(OWNER_LOCK) {
                if (owner?.get() === this) {
                    owner = null
                    PintivBridge.setEventListener(null)
                }
            }
        }
        try {
            super.invalidate()
        } catch (_: Throwable) {
            // Nothing of pintiv's: dropped.
        }
    }

    // ---- Helpers ----

    /** The view for a React tag (main thread only), or null: -1, no view, or the tag isn't mounted. */
    private fun viewForTag(tag: Double): View? {
        if (!tag.isFinite() || tag <= 0 || tag > Int.MAX_VALUE) return null
        val id = tag.toInt()
        return try {
            UIManagerHelper.getUIManagerForReactTag(context, id)?.resolveView(id)
        } catch (_: Throwable) {
            null
        }
    }

    private inline fun guard(name: String, body: () -> Unit) = PintivBridge.guard(name, body)

    /** Runs [body] on the main thread: at once when already there, else on its next turn. Never throws. */
    private fun onMain(name: String, body: () -> Unit) = guard(name) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            guard(name, body)
        } else {
            main.post { guard(name, body) }
        }
    }

    private fun ReadableMap.string(key: String): String? = try {
        if (hasKey(key) && getType(key) == ReadableType.String) getString(key) else null
    } catch (_: Throwable) {
        null
    }

    private fun ReadableMap.optionalBoolean(key: String): Boolean? = try {
        if (hasKey(key) && getType(key) == ReadableType.Boolean) getBoolean(key) else null
    } catch (_: Throwable) {
        null
    }

    private fun ReadableMap.number(key: String): Double? = try {
        if (hasKey(key) && getType(key) == ReadableType.Number) getDouble(key) else null
    } catch (_: Throwable) {
        null
    }

    companion object {
        const val NAME: String = "Pintiv"

        /** At most this many excluded screens and context pairs cross (JavaScript sends at most 100 of each). */
        private const val MAX_EXCLUDED_SCREENS = 100
        private const val MAX_CONTEXT_PAIRS = 100

        private val THEME_COLORS = listOf(
            "primary", "onPrimary", "primaryContainer", "onPrimaryContainer", "surface", "onSurface", "onSurfaceVariant",
            "surfaceContainer", "outline", "outlineVariant", "inverseSurface", "onInverseSurface", "errorContainer",
            "onErrorContainer",
        )

        /** The module holding the SDK's one event slot, so an old one (a reload) never clears a newer one's. */
        private val OWNER_LOCK = Any()

        /** Held weakly: a module React Native dropped (a reload) is never kept alive by pintiv. */
        @Volatile
        private var owner: WeakReference<PintivModule>? = null
    }
}
